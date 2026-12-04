"use server";

import { after } from "next/server";
import { applyScan, resolveScan, type ApplyResult, type ScanResult } from "@/lib/scan";
import { PermissionError, requirePermission } from "@/lib/session";
import { pushPassUpdates } from "@/lib/wallet/apns";

/** Étape 1 : lire le QR. Identifie la carte, ne modifie rien. */
export async function resolveScanAction(code: string): Promise<ScanResult> {
  try {
    const session = await requirePermission("scan", { operate: true });
    return await resolveScan(session, String(code ?? ""));
  } catch (e) {
    if (e instanceof PermissionError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Étape 2 : l'employé confirme l'opération ; le serveur vérifie tout et l'applique une seule fois. */
export async function applyScanAction(input: {
  intentId: string;
  idempotencyKey: string;
  redeem: boolean;
  addStamps: number;
  euros: number;
}): Promise<ApplyResult> {
  try {
    const session = await requirePermission("scan", { operate: true });
    const result = await applyScan(session, {
      intentId: String(input.intentId),
      idempotencyKey: String(input.idempotencyKey),
      redeem: input.redeem === true,
      addStamps: Number(input.addStamps) || 0,
      euros: Number(input.euros) || 0,
    });
    if (result.ok && !result.replay) {
      const id = result.membershipId;
      after(() => pushPassUpdates([id]));
    }
    return result;
  } catch (e) {
    if (e instanceof PermissionError) return { ok: false, error: e.message };
    throw e;
  }
}
