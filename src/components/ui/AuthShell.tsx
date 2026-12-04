import Link from "next/link";
import { PageTransition } from "@/components/motion/PageTransition";
import { Emblem } from "@/components/brand/Emblem";
import { Wordmark } from "@/components/brand/Wordmark";
import styles from "./auth.module.css";

const BANDS = [14, 12, 10, 8.5, 7, 5.5, 4.5, 3.5];

/** Écran d'accès (connexion, inscription) : bloc rouge de marque à gauche, formulaire à droite. */
export function AuthShell({
  space,
  sideTitle,
  sideText,
  title,
  text,
  children,
  footer,
}: {
  space: "Business" | "Client" | "Administration";
  sideTitle: string;
  sideText: string;
  title: string;
  text?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className={styles.screen}>
      <aside className={styles.side}>
        <Link href="/" className={styles.brand}>
          <span className={styles.emblemTile}>
            <Emblem className={styles.emblem} aria-hidden />
          </span>
          <span>
            <Wordmark
              className={styles.wordmark}
              role="img"
              aria-label="Illusive"
            />
            <span className={styles.space}>{space}</span>
          </span>
        </Link>
        <div>
          <p className={styles.sideTitle}>{sideTitle}</p>
          <p className={styles.sideText}>{sideText}</p>
        </div>
        <div className={styles.bands} aria-hidden>
          {BANDS.map((h, i) => (
            <span
              key={i}
              style={{ height: h, animationDelay: `${120 + i * 55}ms` }}
            />
          ))}
        </div>
      </aside>
      <main className={styles.main}>
        <PageTransition className={styles.transition}>
          <div className={styles.card}>
            <Link href="/" className={styles.mobileBrand}>
              <span className={styles.emblemTile}>
                <Emblem className={styles.emblem} aria-hidden />
              </span>
              <Wordmark
                className={styles.wordmark}
                role="img"
                aria-label="Illusive"
              />
            </Link>
            <h1 className={styles.cardTitle}>{title}</h1>
            {text && <p className={styles.cardText}>{text}</p>}
            <div className={styles.body}>{children}</div>
            {footer && <p className={styles.switch}>{footer}</p>}
          </div>
        </PageTransition>
      </main>
    </div>
  );
}
