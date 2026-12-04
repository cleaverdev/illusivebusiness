import "server-only";
import { audit } from "./audit";
import { verifyPassword } from "./crypto";
import { transaction } from "./db";
import { clientIp } from "./request";

export type DeleteAccountResult = { ok: true } | { ok: false; error: string };

/**
 * Suppression définitive d'un compte, à la demande de son titulaire (RGPD, règle App Store 5.1.1(v)).
 * Supprime le profil, les sessions, les cartes et leur historique. Le propriétaire d'un commerce
 * doit d'abord transmettre ou fermer son commerce : sinon les cartes de ses clients disparaîtraient.
 */
export async function deleteAccount(userId: string, password: string): Promise<DeleteAccountResult> {
  return transaction(async (client) => {
    const { rows } = await client.query("select password_hash from users where id = $1 for update", [userId]);
    if (!rows[0]) return { ok: false, error: "Compte introuvable." };
    if (!(await verifyPassword(password, rows[0].password_hash))) return { ok: false, error: "Mot de passe incorrect." };

    const { rows: owner } = await client.query(
      "select 1 from staff_members where user_id = $1 and role = 'owner' and active limit 1",
      [userId],
    );
    if (owner[0]) {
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
    await audit({ userId, action: "user.delete", details: { cards: count[0].n }, ip: await clientIp() }, client);
    await client.query("delete from users where id = $1", [userId]);
    return { ok: true };
  });
}
