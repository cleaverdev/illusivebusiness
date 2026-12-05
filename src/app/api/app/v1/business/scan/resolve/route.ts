import { businessAuth } from "@/lib/app-api/business";
import { body, fail, json, str } from "@/lib/app-api/http";
import { resolveScan } from "@/lib/scan";

/** Étape 1 du scan : identifie la carte du QR présenté par le client. Ne modifie aucun solde. */
export async function POST(req: Request) {
  const auth = await businessAuth(req, "scan", { operate: true });
  if (!auth.ok) return auth.response;
  const result = await resolveScan(auth.session, str((await body(req)).code, 200));
  if (!result.ok) return fail(result.error, 422);
  return json({ card: result.card });
}
