import "server-only";
import QRCode from "qrcode";

/** QR code en SVG (encre foncée sur fond clair, marge de sécurité incluse). */
export function qrSvg(text: string, opts: { dark?: string; light?: string; margin?: number } = {}) {
  return QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: opts.margin ?? 2,
    color: { dark: opts.dark ?? "#111111", light: opts.light ?? "#ffffff" },
  });
}
