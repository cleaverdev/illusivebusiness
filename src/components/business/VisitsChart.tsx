import { formatDayKey, formatInt } from "@/lib/format";
import styles from "./dashboard.module.css";

const W = 800;
const H = 300;
const PAD_X = 40;
const PAD_TOP = 14;

function niceScale(max: number) {
  const raw = Math.max(max, 1) / 5;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  return { top: Math.ceil(Math.max(max, 1) / step) * step, step };
}

/** Regroupe les jours en tranches régulières : 7 j → par jour, 30 j → 5 jours, 90 j → 10 jours. */
function bucketize(days: { day: string; visits: number }[]) {
  const size = days.length <= 7 ? 1 : days.length <= 30 ? 5 : 10;
  const buckets: { from: string; to: string; visits: number }[] = [];
  for (let end = days.length; end > 0; end -= size) {
    const slice = days.slice(Math.max(0, end - size), end);
    buckets.unshift({
      from: slice[0].day,
      to: slice[slice.length - 1].day,
      visits: slice.reduce((s, d) => s + d.visits, 0),
    });
  }
  return { size, buckets };
}

function bucketLabel(b: { from: string; to: string }) {
  return b.from === b.to ? formatDayKey(b.from) : `${formatDayKey(b.from)} – ${formatDayKey(b.to)}`;
}

/** Visites validées sur la période, en courbe : trait d'encre épais et points carrés. */
export function VisitsChart({ days }: { days: { day: string; visits: number }[] }) {
  const total = days.reduce((sum, d) => sum + d.visits, 0);
  const { size, buckets } = bucketize(days);
  const best = buckets.reduce((a, b) => (b.visits > a.visits ? b : a), buckets[0]);
  const { top, step } = niceScale(Math.max(...buckets.map((b) => b.visits)));
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);

  const plotH = H - PAD_TOP;
  const x = (i: number) => PAD_X + (buckets.length === 1 ? 0.5 : i / (buckets.length - 1)) * (W - PAD_X * 2);
  const y = (v: number) => PAD_TOP + plotH - (v / top) * plotH;
  const points = buckets.map((b, i) => `${x(i).toFixed(1)},${y(b.visits).toFixed(1)}`).join(" ");
  const unit = size === 1 ? "par jour" : `par tranche de ${size} jours`;

  return (
    <section className={styles.panel} aria-labelledby="visits-title">
      <div className={styles.panelHead}>
        <h2 id="visits-title" className={styles.panelTitle}>
          Visites <span className={styles.panelTitleUnit}>{unit}</span>
        </h2>
        <p className={styles.panelMeta}>
          {formatInt(total)} visites sur la période
          {best && best.visits > 0 && size > 1 && <> · meilleure tranche : {bucketLabel(best)}</>}
        </p>
      </div>

      {total === 0 ? (
        <div className={styles.chartEmpty}>
          <p className={styles.emptyTitle}>Aucune visite validée sur cette période</p>
          <p className={styles.emptyText}>
            Chaque tampon ou crédit de points validé avec Scan Express apparaîtra ici.
          </p>
        </div>
      ) : (
        <div className={styles.line} aria-hidden>
          <div className={styles.linePlot}>
            {ticks.map((t) => (
              <span key={t} className={styles.lineTick} style={{ top: `${(y(t) / H) * 100}%` }}>
                {formatInt(t)}
              </span>
            ))}
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={styles.lineSvg}>
              {ticks.map((t) => (
                <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} className={t === 0 ? styles.lineBase : styles.lineGrid} />
              ))}
              <line x1={0} x2={0} y1={0} y2={H} className={styles.lineBase} />
              <polyline points={points} className={styles.linePath} />
            </svg>
            {buckets.map((b, i) => (
              <span
                key={b.from}
                className={i === buckets.length - 1 ? styles.lineMarkNow : styles.lineMark}
                style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(b.visits) / H) * 100}%` }}
                title={`${bucketLabel(b)} : ${formatInt(b.visits)} visites`}
              />
            ))}
          </div>
          <div className={styles.lineLabels}>
            {buckets.map((b, i) => (
              <span
                key={b.from}
                style={{ left: `${(x(i) / W) * 100}%` }}
                className={
                  i === buckets.length - 1
                    ? styles.lineLabelNow
                    : (buckets.length - 1 - i) % 2 === 1 && buckets.length > 5
                      ? styles.lineLabelMinor
                      : undefined
                }
              >
                {i === buckets.length - 1 ? "Auj." : formatDayKey(size === 1 ? b.from : b.to)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="visually-hidden">
        <table>
          <caption>Visites validées {unit}</caption>
          <thead>
            <tr>
              <th scope="col">Période</th>
              <th scope="col">Visites</th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((b) => (
              <tr key={b.from}>
                <td>{bucketLabel(b)}</td>
                <td>{b.visits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
