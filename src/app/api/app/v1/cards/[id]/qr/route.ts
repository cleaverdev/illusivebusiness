import { appSession, fail, json, unauthorized } from "@/lib/app-api/http";
import { db } from "@/lib/db";
import { issueLiveToken } from "@/lib/scan";

/** QR à usage unique pour le comptoir, valable 2 minutes. Seul le serveur décide de son effet. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const id = (await params).id;
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("Carte introuvable.", 404);
  const { rows } = await db.query(
    `select m.id from memberships m join programs p on p.id = m.program_id
      where m.id = $1 and m.customer_id = $2 and m.revoked_at is null and p.status = 'published'`,
    [id, session.customerId],
  );
  if (!rows[0]) return fail("Cette carte n'est pas utilisable.", 404);
  return json(await issueLiveToken(id));
}
