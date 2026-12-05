import { after } from "next/server";
import { businessAuth } from "@/lib/app-api/business";
import { body, fail, json, str } from "@/lib/app-api/http";
import { undoScan } from "@/lib/scan";
import { pushPassUpdates } from "@/lib/wallet/apns";

/** Annule le passage que l'employé vient de valider (2 minutes, rien d'autre depuis). */
export async function POST(req: Request) {
  const auth = await businessAuth(req, "scan");
  if (!auth.ok) return auth.response;
  const b = await body(req);
  const result = await undoScan(auth.session, str(b.intentId, 64));
  if (!result.ok) return fail(result.error, 422);
  const id = result.membershipId;
  after(() => pushPassUpdates([id]));
  return json({ balance: result.balance });
}
