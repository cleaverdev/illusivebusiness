import type { Metadata } from "next";
import Link from "next/link";
import { CardFace } from "@/components/cards/CardVisuals";
import ui from "@/components/ui/ui.module.css";
import { getClientSession } from "@/lib/client";
import { cardsForCustomer } from "@/lib/membership";
import styles from "./client.module.css";

export const metadata: Metadata = { title: "Mes cartes" };

export default async function Wallet() {
  const session = await getClientSession();
  const cards = await cardsForCustomer(session.customerId);

  return (
    <main className={ui.form} style={{ gap: 20 }}>
      <header>
        <h1 className={ui.title}>Mes cartes</h1>
        <p className={ui.subtitle}>
          {cards.length === 0
            ? "Votre portefeuille est vide."
            : `${cards.length} carte${cards.length > 1 ? "s" : ""} de fidélité. Touchez une carte pour la présenter au comptoir.`}
        </p>
      </header>

      {cards.length === 0 ? (
        <section className={ui.panel}>
          <p className={ui.emptyTitle}>Ajoutez votre première carte</p>
          <p className={ui.emptyText}>
            Dans un commerce équipé d&apos;Illusive, scannez l&apos;affiche « Votre carte de fidélité » avec l&apos;appareil photo de votre téléphone. La carte apparaîtra ici.
          </p>
        </section>
      ) : (
        <ul className={styles.cards}>
          {cards.map((c) => (
            <li key={c.id}>
              <Link href={`/client/cartes/${c.id}`} className={styles.cardLink}>
                <CardFace
                  kind={c.kind}
                  name={c.name}
                  rewardLabel={c.rewardLabel}
                  required={c.required}
                  balance={c.balance}
                  design={c.design}
                  establishmentName={c.establishment.name}
                />
              </Link>
              <p className={styles.cardPlace}>
                {c.establishment.name}
                {c.programStatus === "archived" && " · programme terminé"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
