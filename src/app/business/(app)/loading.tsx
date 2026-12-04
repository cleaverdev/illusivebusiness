import styles from "@/components/business/states.module.css";

export default function Loading() {
  return (
    <div className={styles.skeletonPage} aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Chargement du tableau de bord…</span>
      <div className={styles.skTitle} />
      <div className={styles.skStats}>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className={styles.skStat}>
            <div className={styles.skLine} />
            <div className={styles.skValue} />
          </div>
        ))}
      </div>
      <div className={styles.skSplit}>
        <div className={styles.skPanel} />
        <div className={styles.skPanel} />
      </div>
    </div>
  );
}
