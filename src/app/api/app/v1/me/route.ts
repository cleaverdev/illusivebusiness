import { deleteAccount } from "@/lib/account";
import { appSession, body, fail, json, publicUser, str, unauthorized } from "@/lib/app-api/http";
import { db } from "@/lib/db";

/** Profil du client connecté. */
export async function GET(req: Request) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const { rows } = await db.query("select phone from customers where id = $1", [session.customerId]);
  return json({ user: { ...publicUser(session.user), phone: rows[0]?.phone ?? null } });
}

/** Modification du prénom, du nom et du téléphone. */
export async function PATCH(req: Request) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const b = await body(req);
  const firstName = str(b.firstName, 60).trim();
  const lastName = str(b.lastName, 60).trim();
  if (!firstName || !lastName) return fail("Indiquez votre prénom et votre nom.");
  const phone = str(b.phone, 30).trim() || null;
  await db.query("update users set first_name = $2, last_name = $3 where id = $1", [session.user.id, firstName, lastName]);
  await db.query("update customers set phone = $2 where id = $1", [session.customerId, phone]);
  await db.query("update memberships set updated_at = now() where customer_id = $1", [session.customerId]);
  return json({ user: { ...publicUser({ ...session.user, firstName, lastName }), phone } });
}

/** Suppression définitive du compte (règle App Store 5.1.1(v)), mot de passe requis. */
export async function DELETE(req: Request) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const result = await deleteAccount(session.user.id, str((await body(req)).password, 500));
  if (!result.ok) return fail(result.error, 400);
  return json({ ok: true });
}
