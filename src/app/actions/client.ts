"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { FormState } from "@/components/ui/Form";
import { audit } from "@/lib/audit";
import { destroySession, MIN_PASSWORD } from "@/lib/auth";
import { getClientSession } from "@/lib/client";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { db } from "@/lib/db";
import { joinProgram } from "@/lib/join";
import { deleteAccount } from "@/lib/account";
import { clientIp } from "@/lib/request";
import { issueLiveToken } from "@/lib/scan";
import { pushPassUpdates } from "@/lib/wallet/apns";

/** Ajoute une carte publiée au portefeuille du client. */
export async function joinProgramAction(_: FormState, fd: FormData): Promise<FormState> {
  const code = String(fd.get("code") ?? "");
  const programId = String(fd.get("programId") ?? "");
  const session = await getClientSession(`/rejoindre/${code}`);
  const result = await joinProgram(session.user.id, session.customerId, code, programId);
  if (!result.ok) return { error: result.error };
  redirect(`/client/cartes/${result.membershipId}?nouvelle=1`);
}

/** Suppression définitive du compte, après confirmation du mot de passe. */
export async function deleteAccountAction(_: FormState, fd: FormData): Promise<FormState> {
  const session = await getClientSession();
  if (String(fd.get("confirm") ?? "") !== "SUPPRIMER") return { error: "Écrivez SUPPRIMER pour confirmer." };
  const result = await deleteAccount(session.user.id, String(fd.get("password") ?? ""));
  if (!result.ok) return { error: result.error };
  await destroySession();
  redirect("/?compte=supprime");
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
