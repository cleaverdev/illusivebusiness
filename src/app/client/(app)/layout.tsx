import Link from "next/link";
import { PageTransition } from "@/components/motion/PageTransition";
import { Emblem } from "@/components/brand/Emblem";
import { Wordmark } from "@/components/brand/Wordmark";
import { getClientSession } from "@/lib/client";
import styles from "./client.module.css";

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const session = await getClientSession();
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/client" className={styles.brand} aria-label="Mes cartes">
          <span className={styles.emblemTile}>
            <Emblem className={styles.emblem} aria-hidden />
          </span>
          <Wordmark className={styles.wordmark} role="img" aria-label="Illusive" />
        </Link>
        <nav className={styles.nav} aria-label="Espace client">
          <Link href="/client">Mes cartes</Link>
          <Link href="/client/compte">{session.user.firstName}</Link>
        </nav>
      </header>
      <div className={styles.content}>
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  );
}
