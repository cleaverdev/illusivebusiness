import { deleteAccount } from "@/lib/account";
import { businessAuth, publicBusiness } from "@/lib/app-api/business";
import { body, fail, json, str } from "@/lib/app-api/http";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/request";

/** Commerçant connecté : profil, établissement choisi, droits. */
export async function GET(req: Request) {
  const auth = await businessAuth(req);
  if (!auth.ok) return auth.response;
  const { rows } = await db.query(
    "select count(*)::int as n from programs where establishment_id = $1 and status = 'published'",
    [auth.session.establishment.id],
  );
  return json({ business: publicBusiness(auth.session, await appUrl(), rows[0].n) });
}

/**
 * Suppression du compte (règle App Store 5.1.1(v)), mot de passe requis. Pour le propriétaire,
 * le commerce est fermé avec le compte : établissements, cartes et historique de ses clients.
 */
export async function DELETE(req: Request) {
  const auth = await businessAuth(req);
  if (!auth.ok) return auth.response;
  const result = await deleteAccount(auth.user.id, str((await body(req)).password, 500), { closeBusiness: true });
  if (!result.ok) return fail(result.error, 400);
  return json({ ok: true });
}
