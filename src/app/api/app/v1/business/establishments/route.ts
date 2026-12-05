import { businessAuth, businessError } from "@/lib/app-api/business";
import { body, json } from "@/lib/app-api/http";
import { addEstablishment } from "@/lib/establishments";

/** Nouvel établissement du même commerce (propriétaire). L'app le choisit ensuite via « X-Establishment ». */
export async function POST(req: Request) {
  const auth = await businessAuth(req, "settings.manage", { operate: true });
  if (!auth.ok) return auth.response;
  const b = await body(req);
  try {
    return json({ id: await addEstablishment(auth.session, { name: b.name, city: b.city }) }, 201);
  } catch (e) {
    return businessError(e);
  }
}
