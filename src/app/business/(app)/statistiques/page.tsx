import type { Metadata } from "next";
import Link from "next/link";
import { BarList } from "@/components/business/BarList";
import { PeriodSwitch } from "@/components/business/PeriodSwitch";
import { StatStrip } from "@/components/business/StatStrip";
import { VisitsChart } from "@/components/business/VisitsChart";
import ui from "@/components/ui/ui.module.css";
import { getDashboard, parsePeriod } from "@/lib/dashboard";
import { formatInt } from "@/lib/format";
import { requirePagePermission } from "@/lib/session";
import { getStats } from "@/lib/stats";
import styles from "./stats.module.css";

export const metadata: Metadata = { title: "Statistiques" };

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const session = await requirePagePermission("stats.read");
  const period = parsePeriod((await searchParams).periode);
  const [data, stats] = await Promise.all([getDashboard(session.establishment.id, period), getStats(session.establishment.id, period)]);

  return (
    <main className={ui.page}>
      <header className={ui.topBar}>
        <div>
          <h1 className={ui.title}>Statistiques</h1>
          <p className={ui.subtitle}>
            {formatInt(stats.totalCustomers)} client{stats.totalCustomers > 1 ? "s" : ""} au total · {formatInt(stats.newCustomers)} nouveau
            {stats.newCustomers > 1 ? "x" : ""} sur {period} jours.
          </p>
        </div>
        <PeriodSwitch current={period} basePath="/business/statistiques" />
      </header>

      <StatStrip data={data} />
      <VisitsChart days={data.dailyVisits} />

      <div className={styles.split}>
        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 14 }}>
            Visites par jour de la semaine
          </h2>
          <BarList unit="visites" items={stats.weekdays.map((d) => ({ label: d.label, value: d.visits }))} />
        </section>
        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 14 }}>
            Visites par heure
          </h2>
          {stats.hours.every((h) => h.visits === 0) ? (
            <p className={ui.muted}>Pas encore de visite sur la période.</p>
          ) : (
            <BarList unit="visites" items={stats.hours.map((h) => ({ label: `${h.hour} h`, value: h.visits }))} />
          )}
        </section>
      </div>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
          Par carte
        </h2>
        {stats.programs.length === 0 ? (
          <p className={ui.muted}>Aucune carte publiée.</p>
        ) : (
          <div className={ui.tableWrap}>
            <table className={ui.table}>
              <thead>
                <tr>
                  <th scope="col">Carte</th>
                  <th scope="col">Clients</th>
                  <th scope="col">Nouveaux</th>
                  <th scope="col">Visites</th>
                  <th scope="col">Récompenses</th>
                </tr>
              </thead>
              <tbody>
                {stats.programs.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {session.permissions.has("cards.manage") ? <Link href={`/business/cartes/${p.id}`}>{p.name}</Link> : p.name}{" "}
                      {p.status === "archived" && <span className={ui.badgeMuted}>Archivée</span>}
                    </td>
                    <td>{formatInt(p.members)}</td>
                    <td>{formatInt(p.newMembers)}</td>
                    <td>{formatInt(p.visits)}</td>
                    <td>{formatInt(p.rewards)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
          Activité de l&apos;équipe
        </h2>
        {stats.staff.length === 0 ? (
          <p className={ui.muted}>Aucune opération sur la période.</p>
        ) : (
          <div className={ui.tableWrap}>
            <table className={ui.table}>
              <thead>
                <tr>
                  <th scope="col">Membre</th>
                  <th scope="col">Opérations</th>
                  <th scope="col">Récompenses remises</th>
                </tr>
              </thead>
              <tbody>
                {stats.staff.map((s) => (
                  <tr key={s.name}>
                    <td>{s.name}</td>
                    <td>{formatInt(s.operations)}</td>
                    <td>{formatInt(s.rewards)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
