import type { Metadata } from "next";
import { Emblem } from "@/components/brand/Emblem";
import { Wordmark } from "@/components/brand/Wordmark";
import { qrSvg } from "@/lib/qr";
import { appUrl } from "@/lib/request";
import { requirePagePermission } from "@/lib/session";
import { PrintButton } from "./PrintButton";
import styles from "./affiche.module.css";

export const metadata: Metadata = { title: "Affiche d'inscription" };

/** Affiche A4 à poser au comptoir : les clients scannent pour rejoindre le programme. */
export default async function Poster() {
  const session = await requirePagePermission("settings.manage");
  const url = `${await appUrl()}/rejoindre/${session.establishment.joinCode}`;
  const qr = await qrSvg(url, { dark: "#2A1416", light: "#FFFFFF", margin: 1 });

  return (
    <div className={styles.screen}>
      <PrintButton />
      <article className={styles.sheet}>
        <header className={styles.head}>
          <p className={styles.place}>{session.establishment.name}</p>
          <h1 className={styles.title}>Votre carte de fidélité, dans votre téléphone.</h1>
        </header>
        <div className={styles.qr} dangerouslySetInnerHTML={{ __html: qr }} />
        <ol className={styles.steps}>
          <li>Scannez ce QR code avec l&apos;appareil photo.</li>
          <li>Créez votre compte Illusive en 30 secondes.</li>
          <li>Ajoutez la carte à Apple Wallet et présentez-la à chaque passage.</li>
        </ol>
        <footer className={styles.foot}>
          <span className={styles.emblem}>
            <Emblem aria-hidden />
          </span>
          <Wordmark className={styles.wordmark} role="img" aria-label="Illusive" />
        </footer>
      </article>
    </div>
  );
}
