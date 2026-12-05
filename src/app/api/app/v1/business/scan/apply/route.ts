import { after } from "next/server";
import { businessAuth } from "@/lib/app-api/business";
import { body, fail, json, str } from "@/lib/app-api/http";
import { applyScan, UNDO_WINDOW_SECONDS } from "@/lib/scan";
import { pushPassUpdates } from "@/lib/wallet/apns";

/** Étape 2 : l'opération confirmée est vérifiée et appliquée une seule fois par le serveur. */
export async function POST(req: Request) {
  const auth = await businessAuth(req, "scan", { operate: true });
  if (!auth.ok) return auth.response;
  const b = await body(req);
  const result = await applyScan(auth.session, {
    intentId: str(b.intentId, 64),
    idempotencyKey: str(b.idempotencyKey, 64),
    redeem: b.redeem === true,
    addStamps: Number(b.addStamps) || 0,
    euros: Number(b.euros) || 0,
  });
  if (!result.ok) return fail(result.error, 422);
  if (!result.replay) {
    const id = result.membershipId;
    after(() => pushPassUpdates([id]));
  }
  return json({
    balance: result.balance,
    required: result.required,
    kind: result.kind,
    summary: result.summary,
    intentId: str(b.intentId, 64),
    undoSeconds: result.replay ? 0 : UNDO_WINDOW_SECONDS,
  });
}
