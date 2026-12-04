import type { Metadata } from "next";
import Link from "next/link";
import { addEstablishmentAction, regenerateJoinCodeAction, updateEstablishmentAction } from "@/app/actions/business";
import { ActionForm, Field, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { formatWhen } from "@/lib/format";
import { qrSvg } from "@/lib/qr";
import { appUrl } from "@/lib/request";
import { requirePagePermission } from "@/lib/session";
import { walletStatus } from "@/lib/wallet/config";
import styles from "./reglages.module.css";

export const metadata: Metadata = { title: "Réglages" };

export default async function SettingsPage() {
  const session = await requirePagePermission("settings.manage");
  const { establishment: e, billing } = session;
  const joinUrl = `${await appUrl()}/rejoindre/${e.joinCode}`;
  const qr = await qrSvg(joinUrl);
  const wallet = walletStatus();

  return (
    <main className={ui.page}>
      <header className={ui.topBar}>
        <div>
          <h1 className={ui.title}>Réglages</h1>
          <p className={ui.subtitle}>{e.name}</p>
        </div>
      </header>

      <div className={styles.grid}>
        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 14 }}>
            Établissement
          </h2>
          <ActionForm action={updateEstablishmentAction}>
            <Field label="Nom affiché aux clients">
              <input className={ui.input} name="name" defaultValue={e.name} maxLength={80} required />
            </Field>
            <Field label="Adresse">
              <input className={ui.input} name="address" defaultValue={e.address ?? ""} maxLength={160} autoComplete="street-address" />
            </Field>
            <div className={ui.row}>
              <Field label="Ville">
                <input className={ui.input} name="city" defaultValue={e.city ?? ""} maxLength={80} />
              </Field>
              <Field label="Téléphone">
                <input className={ui.input} name="phone" defaultValue={e.phone ?? ""} maxLength={30} type="tel" />
              </Field>
            </div>
            <p className={ui.small}>Ces informations figurent au dos des cartes Apple Wallet.</p>
            <div className={ui.actions}>
              <SubmitButton>Enregistrer</SubmitButton>
            </div>
          </ActionForm>
        </section>

        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 6 }}>
            Inscription des clients
          </h2>
          <p className={ui.small} style={{ marginBottom: 14 }}>
            Vos clients scannent ce QR code au comptoir pour créer leur compte et ajouter vos cartes à leur portefeuille.
          </p>
          <div className={styles.join}>
            <div className={styles.qr} dangerouslySetInnerHTML={{ __html: qr }} />
            <div className={ui.form}>
              <input className={ui.input} readOnly value={joinUrl} aria-label="Lien d'inscription" />
              <div className={ui.actions}>
                <Link href="/business/reglages/affiche" className={ui.button} target="_blank">
                  Imprimer l&apos;affiche
                </Link>
              </div>
              <ActionForm action={regenerateJoinCodeAction}>
                <p className={ui.small}>Si le lien a circulé hors de votre commerce, remplacez-le : l&apos;ancien cessera de fonctionner.</p>
                <div className={ui.actions}>
                  <SubmitButton variant="buttonDanger">Remplacer le lien</SubmitButton>
                </div>
              </ActionForm>
            </div>
          </div>
        </section>

        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 6 }}>
            Abonnement
          </h2>
          <p style={{ marginBottom: 14 }}>
            Formule <strong>{billing.planName}</strong> ·{" "}
            {billing.status === "trialing"
              ? billing.canOperate
                ? `essai gratuit jusqu'au ${formatWhen(billing.trialEndsAt!)}`
                : "essai terminé"
              : billing.status === "active"
                ? "actif"
                : billing.status === "past_due"
                  ? "paiement en retard"
                  : "inactif"}
          </p>
          {session.role === "owner" ? (
            <Link href="/business/reglages/abonnement" className={ui.buttonSecondary}>
              Gérer l&apos;abonnement
            </Link>
          ) : (
            <p className={ui.small}>L&apos;abonnement est géré par le propriétaire.</p>
          )}
        </section>

        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 6 }}>
            Apple Wallet
          </h2>
          {!billing.appleWallet ? (
            <p className={ui.muted}>Apple Wallet n&apos;est pas inclus dans la formule {billing.planName}.</p>
          ) : wallet.state === "ready" ? (
            <p className={ui.success}>
              Actif. Vos clients ajoutent leurs cartes à Apple Wallet ; elles se mettent à jour après chaque passage.
            </p>
          ) : (
            <p className={ui.warning}>
              Apple Wallet est momentanément indisponible sur la plateforme Illusive. Les cartes restent utilisables depuis l&apos;espace client.
            </p>
          )}
        </section>

        {session.role === "owner" && (
          <section className={ui.panel}>
            <h2 className={ui.panelTitle} style={{ marginBottom: 6 }}>
              Ajouter un établissement
            </h2>
            <p className={ui.small} style={{ marginBottom: 14 }}>
              {billing.limits.establishments === null
                ? "Votre formule permet plusieurs établissements, chacun avec ses cartes, son équipe et ses clients."
                : `Votre formule permet ${billing.limits.establishments} établissement(s).`}
            </p>
            <ActionForm action={addEstablishmentAction}>
              <div className={ui.row}>
                <Field label="Nom">
                  <input className={ui.input} name="name" maxLength={80} required />
                </Field>
                <Field label="Ville">
                  <input className={ui.input} name="city" maxLength={80} />
                </Field>
              </div>
              <div className={ui.actions}>
                <SubmitButton variant="buttonSecondary">Ajouter</SubmitButton>
              </div>
            </ActionForm>
          </section>
        )}
      </div>
    </main>
  );
}
