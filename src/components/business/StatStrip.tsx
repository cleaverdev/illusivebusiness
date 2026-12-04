import type { DashboardData, Metric } from "@/lib/dashboard";
import {
  formatInt,
  formatPercent,
  formatSignedPercent,
  formatSignedPoints,
  relativeChange,
} from "@/lib/format";
import styles from "./dashboard.module.css";

function Delta({ metric, kind, periodDays }: { metric: Metric; kind: "relative" | "points"; periodDays: number }) {
  const diff = kind === "points" ? metric.value - metric.previous : relativeChange(metric.value, metric.previous);
  const versus = `vs ${periodDays} jours précédents`;
  if (diff === null) return <span className={styles.deltaNeutral}>Pas de période précédente</span>;
  const tone = Math.abs(diff) < 0.005 ? styles.deltaNeutral : diff > 0 ? styles.deltaUp : styles.deltaDown;
  return (
    <span className={tone}>
      {kind === "points" ? formatSignedPoints(diff) : formatSignedPercent(diff)}{" "}
      <span className={styles.deltaVersus}>{versus}</span>
      <span className={styles.deltaVersusShort}>vs {periodDays} j préc.</span>
    </span>
  );
}

export function StatStrip({ data }: { data: DashboardData }) {
  const { periodDays } = data;
  const stats = [
    { label: "Clients actifs", value: formatInt(data.activeCustomers.value), metric: data.activeCustomers, kind: "relative" as const },
    { label: "Visites validées", value: formatInt(data.visits.value), metric: data.visits, kind: "relative" as const },
    {
      label: "Taux de retour",
      hint: "Part des clients de la période déjà venus avant",
      value: formatPercent(data.returnRate.value),
      metric: data.returnRate,
      kind: "points" as const,
    },
    { label: "Récompenses validées", value: formatInt(data.rewardsRedeemed.value), metric: data.rewardsRedeemed, kind: "relative" as const },
  ];

  return (
    <section className={styles.stats} aria-label={`Fidélité sur ${periodDays} jours`}>
      {stats.map((stat) => (
        <div key={stat.label} className={styles.stat}>
          <h2 className={styles.statLabel} title={stat.hint}>
            {stat.label}
          </h2>
          <p className={styles.statValue}>{stat.value}</p>
          <p className={styles.statDelta}>
            <Delta metric={stat.metric} kind={stat.kind} periodDays={periodDays} />
          </p>
        </div>
      ))}
    </section>
  );
}
