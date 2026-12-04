import { appSession, body, fail, json, publicDesign, str, unauthorized } from "@/lib/app-api/http";
import { normalizeDesign } from "@/lib/cards";
import { db } from "@/lib/db";
import { joinProgram } from "@/lib/join";
import { appUrl } from "@/lib/request";

type Params = { params: Promise<{ code: string }> };

/** Cartes proposées par un commerce, à partir du code de son affiche. */
export async function GET(req: Request, { params }: Params) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const code = (await params).code.toUpperCase();
  if (!/^[A-Z0-9]{6,12}$/.test(code)) return fail("Ce code ne correspond à aucun commerce.", 404);
  const { rows: etab } = await db.query("select id, name, city from establishments where join_code = $1", [code]);
  if (!etab[0]) return fail("Ce code ne correspond à aucun commerce.", 404);
  const { rows } = await db.query(
    `select p.id, p.kind, v.name, v.description, v.reward_label, v.stamps_required, v.points_required, v.design,
            (select m.id from memberships m where m.program_id = p.id and m.customer_id = $2 and m.revoked_at is null) as membership_id
       from programs p join program_versions v on v.id = p.published_version
      where p.establishment_id = $1 and p.status = 'published'
      order by p.created_at`,
    [etab[0].id, session.customerId],
  );
  const base = await appUrl();
  return json({
    establishment: { name: etab[0].name, city: etab[0].city },
    programs: rows.map((p) => ({
        id: p.id,
        kind: p.kind,
        name: p.name,
        description: p.description,
        rewardLabel: p.reward_label,
        required: p.kind === "stamps" ? p.stamps_required : p.points_required,
        membershipId: p.membership_id,
        design: publicDesign(normalizeDesign(p.design), base),
    })),
  });
}

/** Ajoute la carte choisie au portefeuille. */
export async function POST(req: Request, { params }: Params) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const code = (await params).code.toUpperCase();
  const result = await joinProgram(session.user.id, session.customerId, code, str((await body(req)).programId, 40));
  if (!result.ok) return fail(result.error, 400);
  return json({ membershipId: result.membershipId }, 201);
}
