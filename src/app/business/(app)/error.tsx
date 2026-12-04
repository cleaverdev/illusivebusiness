"use client";

import styles from "@/components/business/states.module.css";

export default function BusinessError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className={styles.message} role="alert">
      <h1 className={styles.messageTitle}>Impossible de charger vos données</h1>
      <p className={styles.messageText}>
        La connexion au serveur Illusive a échoué. Vos opérations déjà validées sont enregistrées ; réessayez
        dans un instant.
      </p>
      <button type="button" onClick={reset} className={styles.messageAction}>
        Réessayer
      </button>
    </main>
  );
}
