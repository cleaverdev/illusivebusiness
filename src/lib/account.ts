import "server-only";
import { audit } from "./audit";
import { stripe } from "./billing";
import { verifyPassword } from "./crypto";
import { transaction } from "./db";
import { clientIp } from "./request";

export type DeleteAccountResult = { ok: true } | { ok: false; error: string };

/**
 * Suppression définitive d'un compte, à la demande de son titulaire (RGPD, règle App Store 5.1.1(v)).
 * Supprime le profil, les sessions, les cartes et leur historique. Le propriétaire d'un commerce
 * doit d'abord transmettre ou fermer son commerce : sinon les cartes de ses clients disparaîtraient.
 * Avec closeBusiness (app commerçant), les commerces dont il est le seul propriétaire sont fermés avec le
 * compte ; leur abonnement payant en cours est résilié immédiatement, sans autre prélèvement.
 */
export async function deleteAccount(
  userId: string,
  password: string,
  opts: { closeBusiness?: boolean } = {},
): Promise<DeleteAccountResult> {
  return transaction(async (client) => {
    const { rows } = await client.query("select password_hash from users where id = $1 for update", [userId]);
    if (!rows[0]) return { ok: false, error: "Compte introuvable." };
    if (!(await verifyPassword(password, rows[0].password_hash))) return { ok: false, error: "Mot de passe incorrect." };

    const { rows: owner } = await client.query(
      "select 1 from staff_members where user_id = $1 and role = 'owner' and active limit 1",
      [userId],
    );
    let closed: string[] = [];
    if (owner[0] && opts.closeBusiness) {
      // Commerces dont ce compte est le seul propriétaire actif : ils sont fermés avec lui.
      const { rows: merchants } = await client.query(
        `select m.id, m.subscription_status, m.stripe_subscription_id
           from merchants m
          where exists (select 1 from establishments e join staff_members s on s.establishment_id = e.id
                         where e.merchant_id = m.id and s.user_id = $1 and s.role = 'owner' and s.active)
            and not exists (select 1 from establishments e join staff_members s on s.establishment_id = e.id
                             where e.merchant_id = m.id and s.user_id <> $1 and s.role = 'owner' and s.active)
          for update`,
        [userId],
      );
      // Résiliation immédiate chez Stripe avant toute suppression : si elle échoue, rien n'est supprimé.
      const live = merchants.filter(
        (m) => m.stripe_subscription_id && ["active", "past_due", "trialing", "unpaid", "incomplete"].includes(m.subscription_status),
      );
      if (live.length > 0) {
        const s = stripe();
        if (!s) return { ok: false, error: "La suppression est momentanément indisponible. Réessayez plus tard." };
        try {
          for (const m of live) await s.subscriptions.cancel(m.stripe_subscription_id, { prorate: false });
        } catch (e) {
          if (!(e instanceof Error && "code" in e && e.code === "resource_missing")) {
            return { ok: false, error: "La suppression n'a pas pu aboutir. Réessayez dans quelques minutes." };
          }
        }
      }
      closed = merchants.map((m) => m.id as string);
    } else if (owner[0]) {
      return {
        ok: false,
        error: "Ce compte est propriétaire d'un commerce. Écrivez-nous pour fermer le commerce : le compte sera supprimé avec lui.",
      };
    }

    const { rows: count } = await client.query(
      `select count(*)::int as n from memberships m join customers c on c.id = m.customer_id where c.user_id = $1`,
      [userId],
    );
    // L'entrée d'audit ne garde aucune donnée personnelle : l'identifiant sera détaché par la suppression.
    await audit(
      { userId, action: "user.delete", details: { cards: count[0].n, closedMerchants: closed.length }, ip: await clientIp() },
      client,
    );
    if (closed.length > 0) await client.query("delete from merchants where id = any($1)", [closed]);
    await client.query("delete from users where id = $1", [userId]);
    return { ok: true };
  });
}
