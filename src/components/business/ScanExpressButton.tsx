import Link from "next/link";
import { ScanLine } from "lucide-react";
import styles from "./shell.module.css";

/** Accès permanent à Scan Express : bouton dans la barre (desktop) ou flottant (mobile). */
export function ScanExpressButton({ variant }: { variant: "bar" | "floating" }) {
  return (
    <Link
      href="/business/scan"
      className={variant === "bar" ? styles.scanBar : styles.scanFloating}
      aria-label={variant === "floating" ? "Ouvrir Scan Express" : undefined}
    >
      <span className={styles.scanIcon} aria-hidden>
        <ScanLine size={variant === "bar" ? 19 : 24} strokeWidth={2.25} />
      </span>
      <span className={variant === "floating" ? styles.scanFloatingLabel : undefined}>Scan Express</span>
    </Link>
  );
}
