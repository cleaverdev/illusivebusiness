import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { checkoutAction, portalAction } from "@/app/actions/business";
import { ActionForm, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { stripe } from "@/lib/billing";
import { db } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { formatPrice, listPlans } from "@/lib/platform";
import { requirePagePermission } from "@/lib/session";
import styles from "../reglages.module.css";

export const metadata: Metadata = { title: "Abonnement" };

const limit = (n: number | null, one: string, many: string) => (n === null ? `${many} illimité(e)s` : `${n} ${n > 1 ? many : one}`);

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ paiement?: string }> }) {
  const session = await requirePagePermission("settings.manage");
  if (session.role !== "owner") redirect("/business/reglages");
  const { paiement } = await searchParams;
  const [plans, merchant] = await Promise.all([
    listPlans({ publicOnly: true }),
    db.query("select stripe_customer_id, stripe_subscription_id from merchants where id = $1", [session.merchantId]),
  ]);
  const { billing } = session;
  const hasSubscription = !!merchant.rows[0].stripe_subscription_id && billing.status !== "canceled";
  const configured = !!stripe();
  const contact = process.env.ILLUSIVE_CONTACT_EMAIL;

  return (
    <main className={ui.page}>
      <header>
        <Link href="/business/reglages" className={ui.back}>
          <ChevronLeft size={16} aria-hidden /> Réglages
        </Link>
        <h1 className={ui.title}>Abonnement</h1>
        <p className={ui.subtitle}>
          Formule actuelle : <strong>{billing.planName}</strong>
          {billing.status === "trialing" && billing.trialEndsAt && ` · essai gratuit jusqu'au ${formatWhen(billing.trialEndsAt)}`}
          {billing.status === "active" && billing.currentPeriodEnd && ` · renouvellement le ${formatWhen(billing.currentPeriodEnd)}`}
        </p>
      </header>

      {paiement === "ok" && (
        <p className={ui.success}>Merci ! Votre abonnement est en cours d&apos;activation ; cette page se met à jour dès la confirmation de Stripe.</p>
      )}
      {!configured && <p className={ui.warning}>Le paiement en ligne n&apos;est pas encore ouvert sur Illusive. Votre essai continue normalement.</p>}

      {hasSubscription ? (
        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 6 }}>
            Moyen de paiement, factures, changement de formule
          </h2>
          <p className={ui.small} style={{ marginBottom: 14 }}>
            Tout se gère dans l&apos;espace sécurisé Stripe.
          </p>
          <ActionForm action={portalAction}>
            <div className={ui.actions}>
              <SubmitButton pending="Ouverture…">Ouvrir l&apos;espace de facturation</SubmitButton>
            </div>
          </ActionForm>
        </section>
      ) : (
        <div className={styles.plans}>
          {plans.map((p) => (
            <section key={p.code} className={`${ui.panel} ${styles.plan} ${p.code === billing.planCode ? styles.planCurrent : ""}`}>
              <h2 className={ui.panelTitle}>{p.name}</h2>
              <p className={styles.price}>
                {p.monthlyPriceCents > 0 ? (
                  <>
                    {formatPrice(p.monthlyPriceCents, p.currency)} <span>HT / mois</span>
                  </>
                ) : (
                  <span>Sur devis</span>
                )}
              </p>
              {p.description && <p className={ui.muted}>{p.description}</p>}
              <ul className={styles.limits}>
                <li>{limit(p.maxEstablishments, "établissement", "établissements")}</li>
                <li>{limit(p.maxPrograms, "carte active", "cartes actives")}</li>
                <li>{limit(p.maxStaff, "membre d'équipe", "membres d'équipe")}</li>
                <li>{limit(p.maxCustomers, "client", "clients")}</li>
                <li>{p.appleWallet ? "Apple Wallet inclus" : "Sans Apple Wallet"}</li>
              </ul>
              {p.stripePriceId && configured ? (
                <ActionForm action={checkoutAction}>
                  <input type="hidden" name="plan" value={p.code} />
                  <SubmitButton wide variant={p.code === billing.planCode ? "button" : "buttonSecondary"} pending="Redirection…">
                    {p.code === billing.planCode ? "Souscrire à cette formule" : `Choisir ${p.name}`}
                  </SubmitButton>
                </ActionForm>
              ) : contact ? (
                <a href={`mailto:${contact}?subject=${encodeURIComponent(`Formule ${p.name}`)}`} className={ui.buttonSecondary}>
                  Nous contacter
                </a>
              ) : (
                <p className={ui.small}>Disponible sur demande auprès d&apos;Illusive.</p>
              )}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
