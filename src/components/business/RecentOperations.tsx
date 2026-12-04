import Link from "next/link";
import type { DashboardData } from "@/lib/dashboard";
import { formatInt, formatWhen } from "@/lib/format";
import { StripeGauge } from "./StripeGauge";
import styles from "./dashboard.module.css";

type Operation = DashboardData["recentOperations"][number];

function describe(op: Operation) {
  switch (op.kind) {
    case "stamp_add":
      return { label: op.amount > 1 ? `+${op.amount} tampons` : "+1 tampon", tone: styles.opStamp };
    case "points_credit":
      return { label: `+${formatInt(op.amount)} points`, tone: styles.opStamp };
    case "points_debit":
      return { label: `−${formatInt(op.amount)} points`, tone: styles.opDebit };
    case "reward_redeem":
      return { label: "Récompense validée", tone: styles.opReward };
  }
}

export function RecentOperations({ operations }: { operations: Operation[] }) {
  return (
    <section className={`${styles.panel} ${styles.operations}`} aria-labelledby="ops-title">
      <div className={styles.panelHead}>
        <h2 id="ops-title" className={styles.panelTitle}>
          Derniers passages
        </h2>
        <Link href="/business/operations" className={styles.panelLink}>
          Toutes les opérations
        </Link>
      </div>

      {operations.length === 0 ? (
        <div className={styles.listEmpty}>
          <p className={styles.emptyTitle}>Aucun passage pour l&apos;instant</p>
          <p className={styles.emptyText}>Ouvrez Scan Express pour valider la première visite d&apos;un client.</p>
        </div>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Heure</th>
                <th scope="col">Client</th>
                <th scope="col">Opération</th>
                <th scope="col" className={styles.colCard}>
                  Carte
                </th>
                <th scope="col" className={styles.colStaff}>
                  Par
                </th>
                <th scope="col" className={styles.colProgress}>
                  Progression actuelle
                </th>
              </tr>
            </thead>
            <tbody>
              {operations.map((op) => {
                const { label, tone } = describe(op);
                return (
                  <tr key={op.id}>
                    <td className={styles.colTime}>{formatWhen(op.createdAt)}</td>
                    <td className={styles.colName}>
                      <Link href={`/business/clients/${op.customerId}`} className={styles.nameLink}>
                        {op.customerName}
                      </Link>
                    </td>
                    <td>
                      <span className={`${styles.op} ${tone}`}>{label}</span>
                    </td>
                    <td className={styles.colCard}>{op.programName}</td>
                    <td className={styles.colStaff}>{op.staffName ?? "—"}</td>
                    <td className={styles.colProgress}>
                      {op.stampsRequired ? (
                        <span className={styles.progressCell}>
                          <StripeGauge value={op.stamps} total={op.stampsRequired} size={22} />
                          {op.stamps} / {op.stampsRequired}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
