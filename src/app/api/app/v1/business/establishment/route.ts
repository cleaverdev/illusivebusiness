import { after } from "next/server";
import { userFromBearer } from "@/lib/auth";
import { businessAuth, businessError, publicBusiness } from "@/lib/app-api/business";
import { updateEstablishment } from "@/lib/establishments";
import { body, fail, json, str, unauthorized } from "@/lib/app-api/http";
import { createMerchant } from "@/lib/merchants";
import { appUrl, clientIp } from "@/lib/request";
import { loadBusinessSession } from "@/lib/session";
import { pushEstablishmentUpdate } from "@/lib/wallet/apns";

/** Compte existant sans commerce (client, ancien employé…) qui ouvre le sien depuis l'app. */
export async function POST(req: Request) {
  const user = await userFromBearer(req);
  if (!user) return unauthorized();
  const b = await body(req);
  const business = str(b.business, 80).trim();
  if (business.length < 2) return fail("Indiquez le nom de votre commerce.");
  if (b.acceptTerms !== true) return fail("Acceptez les conditions d'utilisation pour continuer.");
  if (await loadBusinessSession(user)) return fail("Ce compte a déjà un commerce.");
  await createMerchant(user.id, { business, city: str(b.city, 80).trim(), businessType: b.businessType, referralSource: b.referralSource });
  const session = await loadBusinessSession(user);
  return json({ business: session ? publicBusiness(session, await appUrl(), 0) : null });
}

/** Coordonnées de l'établissement choisi (nom, adresse, ville, téléphone). */
export async function PATCH(req: Request) {
  const auth = await businessAuth(req, "settings.manage");
  if (!auth.ok) return auth.response;
  const b = await body(req);
  try {
    await updateEstablishment(auth.session, { name: b.name, address: b.address, city: b.city, phone: b.phone }, await clientIp());
  } catch (e) {
    return businessError(e);
  }
  // Le nom et l'adresse figurent sur les cartes Wallet des clients.
  const id = auth.session.establishment.id;
  after(() => pushEstablishmentUpdate(id));
  return json({ ok: true });
}
