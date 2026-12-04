import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { leaveCardAction } from "@/app/actions/client";
import { CardFace } from "@/components/cards/CardVisuals";
import ui from "@/components/ui/ui.module.css";
import { getClientSession } from "@/lib/client";
import { db } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { cardForCustomer } from "@/lib/membership";
import { walletReady } from "@/lib/wallet/config";
import styles from "../../client.module.css";
import { LiveQr } from "./LiveQr";

export const metadata: Metadata = { title: "Ma carte" };

const LABEL: Record<string, (n: number) => string> = {
  stamp_add: (n) => (n > 1 ? `+${n} tampons` : "+1 tampon"),
  points_credit: (n) => `+${n} points`,
  points_debit: (n) => `−${n} points`,
  reward_redeem: () => "Récompense obtenue",
};

export default async function CardDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nouvelle?: string }>;
}) {
  const session = await getClientSession();
  const { id } = await params;
  const { nouvelle } = await searchParams;
  const card = await cardForCustomer(session.customerId, id);
  if (!card || card.revokedAt) notFound();

  const { rows: history } = await db.query(
    "select id, kind, amount, created_at from transactions where membership_id = $1 order by created_at desc limit 30",
    [card.id],
  );
  const active = card.programStatus === "published";
  const ready = card.balance >= card.required;
  const wallet = active && card.appleWallet && walletReady();

  return (
    <main className={styles.detail}>
      <header>
        <Link href="/client" className={ui.back}>
          <ChevronLeft size={16} aria-hidden /> Mes cartes
        </Link>
        <h1 className={ui.title}>{card.name}</h1>
        <p className={ui.subtitle}>{card.establishment.name}</p>
      </header>

      {nouvelle && <p className={ui.success}>Carte ajoutée à votre portefeuille.</p>}

      <CardFace
        kind={card.kind}
        name={card.name}
        rewardLabel={card.rewardLabel}
        required={card.required}
        balance={card.balance}
        design={card.design}
        establishmentName={card.establishment.name}
      />

      <p style={{ fontSize: 17 }}>
        {ready ? (
          <strong>Votre récompense est disponible : {card.rewardLabel}. Demandez-la au comptoir.</strong>
        ) : card.kind === "stamps" ? (
          <>
            Encore <strong>{card.required - card.balance}</strong> tampon{card.required - card.balance > 1 ? "s" : ""} pour obtenir : {card.rewardLabel}.
          </>
        ) : (
          <>
            Encore <strong>{card.required - card.balance}</strong> points pour obtenir : {card.rewardLabel}.
          </>
        )}
      </p>

      {active ? (
        <section className={`${ui.panel} ${styles.present}`}>
          <LiveQr membershipId={card.id} />
          {wallet && (
            <a href={`/api/client/pass/${card.id}`} className={styles.walletButton}>
              Ajouter à Apple Wallet
            </a>
          )}
        </section>
      ) : (
        <p className={ui.notice}>Ce programme de fidélité est terminé. Votre historique reste consultable.</p>
      )}

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 10 }}>
          Historique
        </h2>
        {history.length === 0 ? (
          <p className={ui.muted}>Aucun passage pour l&apos;instant.</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {history.map((h) => (
              <li key={h.id} style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderTop: "1px solid var(--rule)" }}>
                <span>{LABEL[h.kind](h.amount)}</span>
                <span className={ui.small}>{formatWhen(h.created_at.toISOString())}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 10 }}>
          {card.establishment.name}
        </h2>
        {card.description && <p style={{ marginBottom: 8 }}>{card.description}</p>}
        <p className={ui.muted}>{[card.establishment.address, card.establishment.city, card.establishment.phone].filter(Boolean).join(" · ")}</p>
        {card.terms && <p className={ui.small} style={{ marginTop: 8 }}>Conditions : {card.terms}</p>}
      </section>

      <form action={leaveCardAction}>
        <input type="hidden" name="membershipId" value={card.id} />
        <button type="submit" className={ui.buttonDanger}>
          Retirer cette carte
        </button>
        <p className={ui.small} style={{ marginTop: 6 }}>
          Vous pourrez la récupérer avec son solde en scannant de nouveau l&apos;affiche du commerce.
        </p>
      </form>
    </main>
  );
}
