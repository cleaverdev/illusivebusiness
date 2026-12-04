import "server-only";

/**
 * Secret serveur des QR codes. Obligatoire en production ; en développement, une valeur locale
 * fixe est utilisée pour que les QR restent valides entre deux redémarrages.
 */
export function scanSecret() {
  const value = process.env.SCAN_SECRET;
  if (value && value.length >= 32) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SCAN_SECRET manquant ou trop court (32 caractères minimum).");
  }
  return "illusive-dev-scan-secret-not-for-production-use";
}
