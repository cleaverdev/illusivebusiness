import "server-only";
import { audit } from "./audit";
import { transaction } from "./db";
import { clientIp } from "./request";

export type JoinResult = { ok: true; membershipId: string } | { ok: false; error: string };

/**
 * Ajoute une carte publiée au portefeuille d'un client (site et app iPhone).
 * Un client qui revient retrouve sa carte et son historique.
 */
export async function joinProgram(userId: string, customerId: string, code: string, programId: string): Promise<JoinResult> {
  if (!/^[0-9a-f-]{36}$/.test(programId)) return { ok: false, error: "Carte introuvable." };

  return transaction(async (client) => {
    const { rows } = await client.query(
      `select p.id, p.establishment_id, pl.max_customers, m.subscription_status, m.trial_ends_at
         from programs p
         join establishments e on e.id = p.establishment_id
         join merchants m on m.id = e.merchant_id
         join plans pl on pl.code = m.plan_code
        where p.id = $1 and e.join_code = $2 and p.status = 'published'
        for update of p`,
      [programId, code],
    );
    const p = rows[0];
    if (!p) return { ok: false, error: "Cette carte n'est plus disponible." };
    const active =
      p.subscription_status === "active" || p.subscription_status === "past_due" || (p.subscription_status === "trialing" && p.trial_ends_at > new Date());
    if (!active) return { ok: false, error: "Ce commerce n'accepte pas de nouvelles inscriptions pour le moment." };

    const { rows: existing } = await client.query(
      "select id, revoked_at from memberships where program_id = $1 and customer_id = $2",
      [programId, customerId],
    );
    if (existing[0]) {
      if (existing[0].revoked_at) {
        // Retour d'un client : sa carte et son historique sont restaurés.
        await client.query("update memberships set revoked_at = null, updated_at = now() where id = $1", [existing[0].id]);
      }
      return { ok: true, membershipId: existing[0].id as string };
    }

    if (p.max_customers !== null) {
      const { rows: count } = await client.query(
        `select count(distinct m.customer_id)::int as n from memberships m join programs pr on pr.id = m.program_id
          where pr.establishment_id = $1 and m.revoked_at is null`,
        [p.establishment_id],
      );
      if (count[0].n >= p.max_customers) return { ok: false, error: "Ce commerce a atteint son nombre maximal de clients." };
    }
    const { rows: created } = await client.query(
      "insert into memberships (program_id, customer_id) values ($1, $2) returning id",
      [programId, customerId],
    );
    await audit({ userId, establishmentId: p.establishment_id, action: "customer.join", details: { programId }, ip: await clientIp() }, client);
    return { ok: true, membershipId: created[0].id as string };
  });
}
