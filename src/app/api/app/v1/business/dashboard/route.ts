import { businessAuth } from "@/lib/app-api/business";
import { json } from "@/lib/app-api/http";
import { getDashboard } from "@/lib/dashboard";

/** Résumé des 7 derniers jours pour l'accueil de l'app (réservé à qui peut voir les statistiques). */
export async function GET(req: Request) {
  const auth = await businessAuth(req, "stats.read");
  if (!auth.ok) return auth.response;
  const d = await getDashboard(auth.session.establishment.id, 7);
  return json({
    periodDays: d.periodDays,
    publishedPrograms: d.publishedPrograms,
    visits: d.visits,
    activeCustomers: d.activeCustomers,
    rewardsRedeemed: d.rewardsRedeemed,
    dailyVisits: d.dailyVisits,
    rewardsReadyCount: d.rewardsReadyCount,
    recentOperations: d.recentOperations.slice(0, 8).map((o) => ({
      id: o.id,
      createdAt: o.createdAt,
      customerId: o.customerId,
      customerName: o.customerName,
      programName: o.programName,
      kind: o.kind,
      amount: o.amount,
    })),
  });
}
