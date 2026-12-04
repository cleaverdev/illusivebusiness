"use client";

import styles from "./affiche.module.css";

export function PrintButton() {
  return (
    <button type="button" className={styles.print} onClick={() => window.print()}>
      Imprimer
    </button>
  );
}
