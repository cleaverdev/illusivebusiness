import "server-only";
import sharp from "sharp";
import { db } from "./db";

export type MediaKind = "logo" | "strip";

/** Dimensions Apple Wallet (points) : logo 160×50 maximum, bannière de carte 375×123. */
const SIZES: Record<MediaKind, { w: number; h: number; fit: "inside" | "cover" }> = {
  logo: { w: 160, h: 50, fit: "inside" },
  strip: { w: 375, h: 123, fit: "cover" },
};

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

export class MediaError extends Error {}

/** Convertit une image envoyée en PNG @1x et @2x, sans métadonnées, et l'enregistre. */
export async function storeMedia(establishmentId: string, kind: MediaKind, file: File) {
  if (!ACCEPTED.includes(file.type)) throw new MediaError("Format accepté : PNG, JPEG, WebP ou SVG.");
  if (file.size > MAX_BYTES) throw new MediaError("Image trop lourde (5 Mo maximum).");
  const input = Buffer.from(await file.arrayBuffer());
  const { w, h, fit } = SIZES[kind];
  try {
    const render = (scale: number) =>
      sharp(input, { density: 300 })
        .resize(w * scale, h * scale, { fit, withoutEnlargement: false, background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer({ resolveWithObject: true });
    const [one, two] = await Promise.all([render(1), render(2)]);
    const { rows } = await db.query(
      `insert into media (establishment_id, kind, png, png_2x, width, height)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [establishmentId, kind, one.data, two.data, one.info.width, one.info.height],
    );
    return rows[0].id as string;
  } catch {
    throw new MediaError("Image illisible. Essayez un autre fichier.");
  }
}

export async function getMedia(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { rows } = await db.query("select establishment_id, kind, png, png_2x from media where id = $1", [id]);
  return (rows[0] as { establishment_id: string; kind: MediaKind; png: Buffer; png_2x: Buffer } | undefined) ?? null;
}
