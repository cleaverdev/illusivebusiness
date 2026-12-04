import Link from "next/link";
import type { DashboardData } from "@/lib/dashboard";
import { formatInt, formatWhen } from "@/lib/format";
import { StripeGauge } from "./StripeGauge";
import styles from "./dashboard.module.css";

export function RewardsReady({ count, items }: { count: number; items: DashboardData["rewardsReady"] }) {
  return (
    <section className={styles.panel} aria-labelledby="ready-title">
      <div className={styles.panelHead}>
        <h2 id="ready-title" className={styles.panelTitle}>
          Récompenses prêtes
        </h2>
        <span className={styles.count}>{formatInt(count)}</span>
      </div>

      {items.length === 0 ? (
        <div className={styles.listEmpty}>
          <p className={styles.emptyTitle}>Aucune récompense en attente</p>
          <p className={styles.emptyText}>
            Les clients qui atteignent le nombre de tampons requis apparaîtront ici.
          </p>
        </div>
      ) : (
        <>
          <ul className={styles.readyList}>
            {items.map((item) => (
              <li key={item.membershipId} className={styles.readyItem}>
                <StripeGauge value={item.stamps} total={item.stampsRequired} />
                <div className={styles.readyText}>
                  <Link href={`/business/clients/${item.customerId}`} className={`${styles.readyName} ${styles.nameLink}`}>
                    {item.customerName}
                  </Link>
                  <p className={styles.readyMeta}>
                    {item.rewardLabel} · {item.programName}
                  </p>
                </div>
                <p className={styles.readyWhen}>
                  {item.lastVisitAt ? (
                    <>
                      <span className={styles.readyWhenLabel}>Prête depuis</span>
                      {formatWhen(item.lastVisitAt)}
                    </>
                  ) : (
                    "—"
                  )}
                </p>
              </li>
            ))}
          </ul>
          <p className={styles.readyNote}>
            La récompense se valide avec Scan Express, en présence du client.
          </p>
          {count > items.length && (
            <Link href="/business/clients?filtre=recompense" className={styles.panelLink}>
              Voir les {formatInt(count)} clients
            </Link>
          )}
        </>
      )}
    </section>
  );
}
