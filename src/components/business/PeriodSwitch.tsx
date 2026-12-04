import Link from "next/link";
import { PERIODS, type PeriodDays } from "@/lib/dashboard";
import styles from "./dashboard.module.css";

export function PeriodSwitch({ current, basePath = "/business" }: { current: PeriodDays; basePath?: string }) {
  return (
    <nav className={styles.period} aria-label="Période">
      {PERIODS.map((days) => (
        <Link
          key={days}
          href={days === 30 ? basePath : `${basePath}?periode=${days}`}
          className={styles.periodOption}
          aria-current={days === current ? "true" : undefined}
          scroll={false}
        >
          {days} jours
        </Link>
      ))}
    </nav>
  );
}
