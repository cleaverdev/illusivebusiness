import "server-only";
import { audit } from "./audit";
import { shortCode } from "./crypto";
import { db, transaction } from "./db";
import { PermissionError, type BusinessSession } from "./session";

/**
 * Réglages d'établissement partagés par le site et l'app. Le droit « settings.manage » est vérifié par l'appelant.
 */
export class EstablishmentError extends Error {}

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function updateEstablishment(
  session: BusinessSession,
  input: { name: unknown; address?: unknown; city?: unknown; phone?: unknown },
  ip?: string | null,
) {
  const name = clean(input.name, 80);
  if (name.length < 2) throw new EstablishmentError("Indiquez le nom de l'établissement.");
  await db.query("update establishments set name = $2, address = $3, city = $4, phone = $5 where id = $1", [
    session.establishment.id,
    name,
    clean(input.address, 160) || null,
    clean(input.city, 80) || null,
    clean(input.phone, 30) || null,
  ]);
  // Les cartes des clients affichent le nom de l'établissement : elles se mettent à jour.
  await db.query("update memberships m set updated_at = now() from programs p where p.id = m.program_id and p.establishment_id = $1", [session.establishment.id]);
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "establishment.update", ip });
}

/**
 * Rappel de proximité Apple Wallet. Activé : la position (confirmée sur la carte par le commerçant) et
 * le message sont ajoutés aux cartes des clients. Désactivé : le message est retiré, la position conservée.
 */
export async function updateNearby(
  session: BusinessSession,
  input: { enabled: unknown; message?: unknown; latitude?: unknown; longitude?: unknown },
  ip?: string | null,
) {
  const enabled = input.enabled === true;
  const message = clean(input.message, 80);
  const lat = Number(input.latitude);
  const lng = Number(input.longitude);
  const hasPosition = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
  if (enabled) {
    if (message.length < 3) throw new EstablishmentError("Écrivez le message que verront vos clients.");
    if (!hasPosition) throw new EstablishmentError("Placez votre établissement sur la carte.");
  }
  await db.query(
    `update establishments set nearby_message = $2,
            latitude = coalesce($3, latitude), longitude = coalesce($4, longitude)
      where id = $1`,
    [session.establishment.id, enabled ? message : null, hasPosition ? lat : null, hasPosition ? lng : null],
  );
  await db.query("update memberships m set updated_at = now() from programs p where p.id = m.program_id and p.establishment_id = $1", [session.establishment.id]);
  await audit({
    userId: session.user.id,
    establishmentId: session.establishment.id,
    action: "establishment.nearby",
    details: { enabled },
    ip,
  });
}

/** Ajoute un établissement au commerce (propriétaire uniquement, dans la limite de la formule). Renvoie son identifiant. */
export async function addEstablishment(session: BusinessSession, input: { name: unknown; city?: unknown }) {
  if (session.role !== "owner") throw new EstablishmentError("Seul le propriétaire peut ajouter un établissement.");
  const name = clean(input.name, 80);
  if (name.length < 2) throw new EstablishmentError("Indiquez le nom du nouvel établissement.");
  const limit = session.billing.limits.establishments;
  return transaction(async (client) => {
    const { rows } = await client.query("select count(*)::int as n from establishments where merchant_id = $1", [session.merchantId]);
    if (limit !== null && rows[0].n >= limit) {
      throw new PermissionError(`Votre compte est limité à ${limit} établissement(s).`);
    }
    const { rows: etab } = await client.query(
      "insert into establishments (merchant_id, name, city, join_code) values ($1, $2, $3, $4) returning id",
      [session.merchantId, name, clean(input.city, 80) || null, shortCode(8)],
    );
    await client.query("insert into staff_members (establishment_id, user_id, role) values ($1, $2, 'owner')", [etab[0].id, session.user.id]);
    await audit({ userId: session.user.id, establishmentId: etab[0].id, action: "establishment.create" }, client);
    return etab[0].id as string;
  });
}

/** Nouveau code d'inscription : l'ancien lien et l'ancienne affiche cessent de fonctionner. */
export async function regenerateJoinCode(session: BusinessSession) {
  const code = shortCode(8);
  await db.query("update establishments set join_code = $2 where id = $1", [session.establishment.id, code]);
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "establishment.join_code_reset" });
  return code;
}
