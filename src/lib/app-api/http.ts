import "server-only";
import { userFromBearer, type User } from "../auth";
import type { CardDesign } from "../cards";
import { db } from "../db";
import type { MembershipCard } from "../membership";
import { walletReady } from "../wallet/config";

/**
 * Outils communs de l'API de l'app iPhone (/api/app/v1). Authentification par jeton
 * « Authorization: Bearer », réponses JSON, messages d'erreur en français prêts à afficher.
 */
export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export function fail(error: string, status = 400) {
  return json({ error }, status);
}

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const value = await req.json();
    return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");

export interface AppSession {
  user: User & { token: string };
  customerId: string;
}

/** Client authentifié par son jeton ; le portefeuille est créé au premier accès, comme sur le site. */
export async function appSession(req: Request): Promise<AppSession | null> {
  const user = await userFromBearer(req);
  if (!user) return null;
  const { rows } = await db.query(
    `insert into customers (user_id) values ($1)
     on conflict (user_id) do update set user_id = excluded.user_id returning id`,
    [user.id],
  );
  return { user, customerId: rows[0].id };
}

export const unauthorized = () => fail("Votre session a expiré. Reconnectez-vous.", 401);

export function publicUser(user: User) {
  return { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName };
}

const mediaUrl = (base: string, id: string | null) => (id ? `${base}/api/media/${id}` : null);

/** Apparence d'une carte, avec les adresses complètes des images. */
export function publicDesign(design: CardDesign, base: string) {
  return {
    background: design.background,
    foreground: design.foreground,
    label: design.label,
    stampShape: design.stampShape,
    logoText: design.logoText,
    logoUrl: mediaUrl(base, design.logoMediaId),
    stripUrl: mediaUrl(base, design.stripMediaId),
  };
}

/** Carte telle que l'app l'affiche. Aucune donnée Wallet interne (numéro de série, jeton) n'en sort. */
export function publicCard(card: MembershipCard, base: string) {
  const active = card.programStatus === "published";
  return {
    id: card.id,
    kind: card.kind,
    name: card.name,
    description: card.description,
    rewardLabel: card.rewardLabel,
    terms: card.terms,
    required: card.required,
    balance: card.balance,
    active,
    walletAvailable: active && card.appleWallet && walletReady(),
    joinedAt: card.joinedAt,
    lastVisitAt: card.lastVisitAt,
    establishment: card.establishment,
    design: publicDesign(card.design, base),
  };
}
