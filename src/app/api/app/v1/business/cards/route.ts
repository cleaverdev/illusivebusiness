import { businessAuth, businessError } from "@/lib/app-api/business";
import { cardSummaryJson } from "@/lib/app-api/cards";
import { body, json, str } from "@/lib/app-api/http";
import { createProgram, listPrograms } from "@/lib/programs";
import { appUrl } from "@/lib/request";

/** Cartes de l'établissement (publiées, brouillons, archivées). */
export async function GET(req: Request) {
  const auth = await businessAuth(req, "cards.manage");
  if (!auth.ok) return auth.response;
  const base = await appUrl();
  const cards = await listPrograms(auth.session.establishment.id);
  return json({ cards: cards.map((c) => cardSummaryJson(c, base)) });
}

/** Nouvelle carte (brouillon) : tampons ou points. */
export async function POST(req: Request) {
  const auth = await businessAuth(req, "cards.manage", { operate: true });
  if (!auth.ok) return auth.response;
  const b = await body(req);
  try {
    const id = await createProgram(auth.session, b.kind === "points" ? "points" : "stamps", str(b.name, 40));
    return json({ id }, 201);
  } catch (e) {
    return businessError(e);
  }
}
