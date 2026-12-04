import Link from "next/link";
import styles from "./ui.module.css";

/** Pagination par lien : conserve les autres paramètres de recherche. */
export function Pager({
  page,
  total,
  pageSize,
  basePath,
  params,
}: {
  page: number;
  total: number;
  pageSize: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
    sp.set("page", String(p));
    return `${basePath}?${sp}`;
  };
  return (
    <nav className={styles.pager} aria-label="Pagination">
      {page > 1 ? (
        <Link href={href(page - 1)} className={styles.link}>
          Page précédente
        </Link>
      ) : (
        <span />
      )}
      <span className={styles.small}>
        Page {page} sur {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className={styles.link}>
          Page suivante
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
