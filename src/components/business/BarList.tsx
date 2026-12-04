import { formatInt } from "@/lib/format";
import styles from "./barlist.module.css";

/** Répartition simple : une ligne par catégorie, barre d'encre proportionnelle, valeur en clair. */
export function BarList({ items, unit }: { items: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.label} className={styles.row}>
          <span className={styles.label}>{item.label}</span>
          <span className={styles.track} aria-hidden>
            <span className={styles.bar} style={{ width: `${(item.value / max) * 100}%` }} />
          </span>
          <span className={styles.value}>
            {formatInt(item.value)}
            <span className="visually-hidden"> {unit}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
