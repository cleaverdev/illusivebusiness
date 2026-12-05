import { businessAuth } from "@/lib/app-api/business";
import { json } from "@/lib/app-api/http";
import { db } from "@/lib/db";

/**
 * Chiffres du jour pour le widget de l'écran d'accueil : passages et récompenses depuis minuit (heure de Paris),
 * même définition qu'un passage dans le tableau de bord.
 */
export async function GET(req: Request) {
  const auth = await businessAuth(req, "stats.read");
  if (!auth.ok) return auth.response;
  const { rows } = await db.query(
    `select count(*) filter (where t.kind in ('stamp_add', 'points_credit', 'reward_redeem'))::int as visits,
            count(*) filter (where t.kind = 'reward_redeem')::int as rewards,
            max(t.created_at) as last_at
       from transactions t
       join memberships m on m.id = t.membership_id
       join programs p on p.id = m.program_id
      where p.establishment_id = $1
        and t.created_at >= (date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris')`,
    [auth.session.establishment.id],
  );
  return json({
    establishmentName: auth.session.establishment.name,
    visits: rows[0].visits,
    rewards: rows[0].rewards,
    lastVisitAt: rows[0].last_at,
  });
}
