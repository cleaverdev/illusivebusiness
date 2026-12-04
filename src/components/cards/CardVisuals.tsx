import type { CardDesign, ProgramKind } from "@/lib/cards";
import styles from "./cards.module.css";

export interface CardVisualProps {
  kind: ProgramKind;
  name: string;
  rewardLabel: string;
  required: number;
  balance: number;
  design: CardDesign;
  establishmentName: string;
  holder?: string;
  /** Contenu du QR (SVG déjà rendu) pour l'aperçu Wallet. */
  qr?: React.ReactNode;
  compact?: boolean;
}

const mediaUrl = (id: string) => `/api/media/${id}`;

function Stamps({ design, balance, required }: { design: CardDesign; balance: number; required: number }) {
  const count = Math.max(1, Math.min(required, 50));
  const cols = count <= 6 ? count : Math.min(10, Math.ceil(count / Math.ceil(count / 10)));
  return (
    <div className={styles.stamps} style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={design.stampShape === "square" ? styles.stampSquare : styles.stamp}
          style={{
            borderColor: design.foreground,
            background: i < balance ? design.foreground : "transparent",
            opacity: i < balance ? 1 : 0.6,
          }}
        />
      ))}
    </div>
  );
}

function Logo({ design, establishmentName }: { design: CardDesign; establishmentName: string }) {
  return (
    <span className={styles.logoRow}>
      {design.logoMediaId && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl(design.logoMediaId)} alt="" className={styles.logoImg} />
      )}
      <span className={styles.logoText}>{design.logoText || establishmentName}</span>
    </span>
  );
}

/** Carte telle qu'elle apparaît dans Illusive (portefeuille client, liste des cartes). */
export function CardFace(p: CardVisualProps) {
  const { design } = p;
  const ready = p.balance >= p.required;
  return (
    <div
      className={`${styles.face} ${p.compact ? styles.faceCompact : ""}`}
      style={{ background: design.background, color: design.foreground }}
    >
      <div className={styles.faceTop}>
        <Logo design={design} establishmentName={p.establishmentName} />
        <span className={styles.faceKind} style={{ color: design.label }}>
          {p.kind === "stamps" ? "Tampons" : "Points"}
        </span>
      </div>
      <p className={styles.faceName}>{p.name || "Nom de la carte"}</p>
      {p.kind === "stamps" ? (
        <Stamps design={design} balance={p.balance} required={p.required} />
      ) : (
        <p className={styles.facePoints}>
          {p.balance}
          <span style={{ color: design.label }}> / {p.required} pts</span>
        </p>
      )}
      <div className={styles.faceBottom}>
        <span style={{ color: design.label }}>Récompense</span>
        <span className={styles.faceReward}>{ready ? `Disponible : ${p.rewardLabel}` : p.rewardLabel || "—"}</span>
      </div>
    </div>
  );
}

/** Aperçu du pass Apple Wallet (carte de magasin) généré pour cette carte. */
export function WalletPreview(p: CardVisualProps) {
  const { design } = p;
  const remaining = Math.max(0, p.required - p.balance);
  return (
    <div className={styles.wallet} style={{ background: design.background, color: design.foreground }}>
      <div className={styles.walletHeader}>
        <Logo design={design} establishmentName={p.establishmentName} />
        <span className={styles.walletField}>
          <span style={{ color: design.label }}>{p.kind === "stamps" ? "TAMPONS" : "POINTS"}</span>
          <strong>{p.kind === "stamps" ? `${p.balance}/${p.required}` : p.balance}</strong>
        </span>
      </div>
      <div
        className={styles.walletStrip}
        style={
          design.stripMediaId
            ? { backgroundImage: `linear-gradient(${design.background}8C, ${design.background}8C), url(${mediaUrl(design.stripMediaId)})` }
            : undefined
        }
      >
        {p.kind === "stamps" ? (
          <Stamps design={design} balance={p.balance} required={p.required} />
        ) : !design.stripMediaId ? (
          <span className={styles.walletPrimary}>
            <span style={{ color: design.label }}>Solde</span>
            <strong>{p.balance} pts</strong>
          </span>
        ) : null}
      </div>
      <div className={styles.walletFields}>
        <span className={styles.walletField}>
          <span style={{ color: design.label }}>RÉCOMPENSE</span>
          <strong>{p.rewardLabel || "—"}</strong>
        </span>
        <span className={`${styles.walletField} ${styles.walletFieldEnd}`}>
          <span style={{ color: design.label }}>PROGRESSION</span>
          <strong>
            {remaining === 0
              ? "Récompense disponible"
              : p.kind === "stamps"
                ? `Encore ${remaining} tampon${remaining > 1 ? "s" : ""}`
                : `Encore ${remaining} points`}
          </strong>
        </span>
      </div>
      <div className={styles.walletFields}>
        <span className={styles.walletField}>
          <span style={{ color: design.label }}>TITULAIRE</span>
          <strong>{p.holder ?? "Prénom Nom"}</strong>
        </span>
      </div>
      <div className={styles.walletQr}>{p.qr ?? <span className={styles.walletQrPlaceholder}>QR code personnel du client, renouvelé après chaque passage</span>}</div>
    </div>
  );
}
