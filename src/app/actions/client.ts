"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { FormState } from "@/components/ui/Form";
import { audit } from "@/lib/audit";
import { destroySession, MIN_PASSWORD } from "@/lib/auth";
import { getClientSession } from "@/lib/client";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { db, transaction } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { issueLiveToken } from "@/lib/scan";
import { pushPassUpdates } from "@/lib/wallet/apns";

/** Ajoute une carte publiée au portefeuille du client. */
export async function joinProgramAction(_: FormState, fd: FormData): Promise<FormState> {
  const code = String(fd.get("code") ?? "");
  const programId = String(fd.get("programId") ?? "");
  const session = await getClientSession(`/rejoindre/${code}`);
  if (!/^[0-9a-f-]{36}$/.test(programId)) return { error: "Carte introuvable." };

  const result = await transaction(async (client) => {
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
    if (!p) return { error: "Cette carte n'est plus disponible." };
    const active =
      p.subscription_status === "active" || p.subscription_status === "past_due" || (p.subscription_status === "trialing" && p.trial_ends_at > new Date());
    if (!active) return { error: "Ce commerce n'accepte pas de nouvelles inscriptions pour le moment." };

    const { rows: existing } = await client.query(
      "select id, revoked_at from memberships where program_id = $1 and customer_id = $2",
      [programId, session.customerId],
    );
    if (existing[0]) {
      if (existing[0].revoked_at) {
        // Retour d'un client : sa carte et son historique sont restaurés.
        await client.query("update memberships set revoked_at = null, updated_at = now() where id = $1", [existing[0].id]);
      }
      return { id: existing[0].id as string };
    }

    if (p.max_customers !== null) {
      const { rows: count } = await client.query(
        `select count(distinct m.customer_id)::int as n from memberships m join programs pr on pr.id = m.program_id
          where pr.establishment_id = $1 and m.revoked_at is null`,
        [p.establishment_id],
      );
      if (count[0].n >= p.max_customers) return { error: "Ce commerce a atteint son nombre maximal de clients." };
    }
    const { rows: created } = await client.query(
      "insert into memberships (program_id, customer_id) values ($1, $2) returning id",
      [programId, session.customerId],
    );
    await audit({ userId: session.user.id, establishmentId: p.establishment_id, action: "customer.join", details: { programId }, ip: await clientIp() }, client);
    return { id: created[0].id as string };
  });

  if ("error" in result) return { error: result.error };
  redirect(`/client/cartes/${result.id}?nouvelle=1`);
}

/** QR à usage unique pour présenter la carte au comptoir (valable 2 minutes). */
export async function liveQrAction(membershipId: string): Promise<{ code: string; expiresInSeconds: number } | { error: string }> {
  const session = await getClientSession();
  const { rows } = await db.query(
    `select m.id from memberships m join programs p on p.id = m.program_id
      where m.id = $1 and m.customer_id = $2 and m.revoked_at is null and p.status = 'published'`,
    [membershipId, session.customerId],
  );
  if (!rows[0]) return { error: "Cette carte n'est pas utilisable." };
  return issueLiveToken(membershipId);
}

/** Le client retire une carte : l'historique est conservé, le pass Wallet est annulé. */
export async function leaveCardAction(fd: FormData) {
  const session = await getClientSession();
  const id = String(fd.get("membershipId") ?? "");
  const { rows } = await db.query(
    "update memberships set revoked_at = now(), updated_at = now() where id = $1 and customer_id = $2 and revoked_at is null returning id",
    [id, session.customerId],
  );
  if (rows[0]) {
    await audit({ userId: session.user.id, action: "customer.leave", details: { membershipId: id } });
    after(() => pushPassUpdates([id]));
  }
  redirect("/client");
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const session = await getClientSession();
  const firstName = String(fd.get("firstName") ?? "").trim().slice(0, 60);
  const lastName = String(fd.get("lastName") ?? "").trim().slice(0, 60);
  if (!firstName || !lastName) return { error: "Indiquez votre prénom et votre nom." };
  await db.query("update users set first_name = $2, last_name = $3 where id = $1", [session.user.id, firstName, lastName]);
  await db.query("update customers set phone = $2 where id = $1", [session.customerId, String(fd.get("phone") ?? "").trim().slice(0, 30) || null]);
  // Le nom figure sur les pass Wallet : on les met à jour.
  const { rows } = await db.query("update memberships set updated_at = now() where customer_id = $1 returning id", [session.customerId]);
  after(() => pushPassUpdates(rows.map((r) => r.id)));
  revalidatePath("/client", "layout");
  return { success: "Profil enregistré." };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const session = await getClientSession();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (next.length < MIN_PASSWORD) return { error: `Le nouveau mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.` };
  const { rows } = await db.query("select password_hash from users where id = $1", [session.user.id]);
  if (!(await verifyPassword(current, rows[0].password_hash))) return { error: "Mot de passe actuel incorrect." };
  await db.query("update users set password_hash = $2 where id = $1", [session.user.id, await hashPassword(next)]);
  // Déconnecte les autres appareils.
  await db.query("delete from sessions where user_id = $1", [session.user.id]);
  await audit({ userId: session.user.id, action: "user.password_change", ip: await clientIp() });
  await destroySession();
  redirect("/client/connexion?motdepasse=1");
}
