import { after } from "next/server";
import { appSession, fail, json, publicCard, unauthorized } from "@/lib/app-api/http";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { cardForCustomer } from "@/lib/membership";
import { appUrl } from "@/lib/request";
import { pushPassUpdates } from "@/lib/wallet/apns";

type Params = { params: Promise<{ id: string }> };

/** Détail d'une carte, avec son historique de passages. */
export async function GET(req: Request, { params }: Params) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const card = await cardForCustomer(session.customerId, (await params).id);
  if (!card || card.revokedAt) return fail("Carte introuvable.", 404);
  const { rows } = await db.query(
    "select id, kind, amount, created_at from transactions where membership_id = $1 order by created_at desc limit 30",
    [card.id],
  );
  return json({
    card: publicCard(card, await appUrl()),
    history: rows.map((r) => ({ id: r.id, kind: r.kind, amount: r.amount, createdAt: (r.created_at as Date).toISOString() })),
  });
}

/** Le client retire la carte : l'historique est conservé, le pass Wallet est annulé. */
export async function DELETE(req: Request, { params }: Params) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("Carte introuvable.", 404);
  const { rows } = await db.query(
    "update memberships set revoked_at = now(), updated_at = now() where id = $1 and customer_id = $2 and revoked_at is null returning id",
    [id, session.customerId],
  );
  if (!rows[0]) return fail("Carte introuvable.", 404);
  await audit({ userId: session.user.id, action: "customer.leave", details: { membershipId: id } });
  after(() => pushPassUpdates([id]));
  return json({ ok: true });
}
