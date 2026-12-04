import { appSession, json, publicCard, unauthorized } from "@/lib/app-api/http";
import { cardsForCustomer } from "@/lib/membership";
import { appUrl } from "@/lib/request";

/** Portefeuille du client : toutes ses cartes actives. */
export async function GET(req: Request) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const base = await appUrl();
  const cards = await cardsForCustomer(session.customerId);
  return json({ cards: cards.map((c) => publicCard(c, base)) });
}
