import { businessAuth } from "@/lib/app-api/business";
import { json } from "@/lib/app-api/http";
import { getDashboard, parsePeriod } from "@/lib/dashboard";
import { getStats } from "@/lib/stats";

/** Statistiques détaillées sur 7, 30 ou 90 jours (chiffres réels de l'établissement). */
export async function GET(req: Request) {
  const auth = await businessAuth(req, "stats.read");
  if (!auth.ok) return auth.response;
  const days = parsePeriod(new URL(req.url).searchParams.get("days") ?? undefined);
  const id = auth.session.establishment.id;
  const [d, s] = await Promise.all([getDashboard(id, days), getStats(id, days)]);
  return json({
    periodDays: days,
    visits: d.visits,
    activeCustomers: d.activeCustomers,
    rewardsRedeemed: d.rewardsRedeemed,
    dailyVisits: d.dailyVisits,
    programs: s.programs,
    weekdays: s.weekdays,
    hours: s.hours,
    staff: s.staff,
    newCustomers: s.newCustomers,
    totalCustomers: s.totalCustomers,
  });
}
