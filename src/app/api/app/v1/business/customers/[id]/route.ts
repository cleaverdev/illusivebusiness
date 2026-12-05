import { businessAuth } from "@/lib/app-api/business";
import { fail, json } from "@/lib/app-api/http";
import { getCustomer } from "@/lib/customers";

type Params = { params: Promise<{ id: string }> };

/** Fiche d'un client : ses cartes dans l'établissement et son historique. */
export async function GET(req: Request, { params }: Params) {
  const auth = await businessAuth(req, "customers.read");
  if (!auth.ok) return auth.response;
  const customer = await getCustomer(auth.session.establishment.id, (await params).id);
  if (!customer) return fail("Client introuvable.", 404);
  return json({ customer: { ...customer, history: customer.history.slice(0, 30) } });
}
