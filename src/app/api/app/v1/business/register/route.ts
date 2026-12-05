import { createAppSession, registerUser } from "@/lib/auth";
import { publicBusiness } from "@/lib/app-api/business";
import { body, fail, json, str } from "@/lib/app-api/http";
import { createMerchant } from "@/lib/merchants";
import { appUrl } from "@/lib/request";
import { loadBusinessSession } from "@/lib/session";

/** Inscription d'un commerçant depuis l'app : compte, commerce, essai gratuit, puis jeton de session. */
export async function POST(req: Request) {
  const b = await body(req);
  const business = str(b.business, 80).trim();
  if (business.length < 2) return fail("Indiquez le nom de votre commerce.");
  if (b.acceptTerms !== true) return fail("Acceptez les conditions d'utilisation pour continuer.");

  const result = await registerUser({
    email: str(b.email),
    password: str(b.password, 500),
    firstName: str(b.firstName, 60),
    lastName: str(b.lastName, 60),
  });
  if (!result.ok) return fail(result.error);
  await createMerchant(result.userId, {
    business,
    city: str(b.city, 80).trim(),
    businessType: b.businessType,
    referralSource: b.referralSource,
  });
  const token = await createAppSession(result.userId);
  const user = { id: result.userId, email: str(b.email).trim().toLowerCase(), firstName: str(b.firstName, 60).trim(), lastName: str(b.lastName, 60).trim(), isAdmin: false };
  const session = await loadBusinessSession(user);
  return json({ token, business: session ? publicBusiness(session, await appUrl(), 0) : null });
}
