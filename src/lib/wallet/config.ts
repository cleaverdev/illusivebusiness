import "server-only";
import { X509Certificate } from "node:crypto";
import { readFileSync } from "node:fs";

/**
 * Configuration Apple Wallet, lue uniquement côté serveur. Les certificats et la clé privée
 * ne transitent jamais vers le navigateur.
 *
 * Variables : APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, et pour chaque fichier PEM soit *_PATH soit *_BASE64 :
 * APPLE_PASS_CERT (certificat du Pass Type ID), APPLE_PASS_KEY (clé privée), APPLE_WWDR (certificat
 * Apple WWDR G4), plus APPLE_PASS_KEY_PASSPHRASE si la clé est chiffrée.
 */
export interface WalletConfig {
  passTypeId: string;
  teamId: string;
  signerCert: Buffer;
  signerKey: Buffer;
  signerKeyPassphrase?: string;
  wwdr: Buffer;
  certificateExpiresAt: Date;
}

export type WalletStatus =
  | { state: "ready"; config: WalletConfig }
  | { state: "missing"; missing: string[] }
  | { state: "expired"; expiredAt: Date }
  | { state: "invalid"; error: string };

function readPem(name: string): Buffer | null {
  const path = process.env[`${name}_PATH`];
  if (path) return readFileSync(path);
  const b64 = process.env[`${name}_BASE64`];
  if (b64) return Buffer.from(b64, "base64");
  return null;
}

let cached: { at: number; status: WalletStatus } | null = null;

export function walletStatus(): WalletStatus {
  if (cached && Date.now() - cached.at < 60_000) return cached.status;
  const status = computeStatus();
  cached = { at: Date.now(), status };
  return status;
}

function computeStatus(): WalletStatus {
  const passTypeId = process.env.APPLE_PASS_TYPE_ID;
  const teamId = process.env.APPLE_TEAM_ID;
  try {
    const signerCert = readPem("APPLE_PASS_CERT");
    const signerKey = readPem("APPLE_PASS_KEY");
    const wwdr = readPem("APPLE_WWDR");
    const missing = [
      !passTypeId && "APPLE_PASS_TYPE_ID",
      !teamId && "APPLE_TEAM_ID",
      !signerCert && "APPLE_PASS_CERT_PATH",
      !signerKey && "APPLE_PASS_KEY_PATH",
      !wwdr && "APPLE_WWDR_PATH",
    ].filter(Boolean) as string[];
    if (missing.length) return { state: "missing", missing };

    const cert = new X509Certificate(signerCert!);
    const expiresAt = new Date(cert.validTo);
    if (expiresAt < new Date()) return { state: "expired", expiredAt: expiresAt };
    if (!cert.subject.includes(passTypeId!)) {
      return { state: "invalid", error: `Le certificat ne correspond pas au Pass Type ID ${passTypeId}.` };
    }
    return {
      state: "ready",
      config: {
        passTypeId: passTypeId!,
        teamId: teamId!,
        signerCert: signerCert!,
        signerKey: signerKey!,
        signerKeyPassphrase: process.env.APPLE_PASS_KEY_PASSPHRASE || undefined,
        wwdr: wwdr!,
        certificateExpiresAt: expiresAt,
      },
    };
  } catch (error) {
    return { state: "invalid", error: (error as Error).message };
  }
}

/** Jours restants avant l'expiration du certificat, ou null s'il n'est pas configuré. */
export function certificateDaysLeft() {
  const s = walletStatus();
  return s.state === "ready" ? Math.floor((s.config.certificateExpiresAt.getTime() - Date.now()) / 86_400_000) : null;
}

export function walletReady() {
  return walletStatus().state === "ready";
}
