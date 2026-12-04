import Link from "next/link";
import { PageTransition } from "@/components/motion/PageTransition";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { switchEstablishmentAction } from "@/app/actions/business";
import { Emblem } from "@/components/brand/Emblem";
import { Wordmark } from "@/components/brand/Wordmark";
import { EstablishmentSwitcher } from "@/components/business/EstablishmentSwitcher";
import { navFor } from "@/components/business/nav";
import { RailNav, TabBar } from "@/components/business/NavLinks";
import { ScanExpressButton } from "@/components/business/ScanExpressButton";
import styles from "@/components/business/shell.module.css";
import { getBusinessSession, type BusinessSession } from "@/lib/session";

const ROLE_LABEL = { owner: "Propriétaire", manager: "Responsable", employee: "Employé" } as const;

function daysLeft(iso: string | null) {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

function BillingBanner({ session }: { session: BusinessSession }) {
  const { billing } = session;
  const canManage = session.permissions.has("settings.manage");
  const link = canManage ? <Link href="/business/reglages/abonnement">Choisir une formule</Link> : null;

  if (!billing.canOperate) {
    return (
      <div className={styles.billingBanner} role="status">
        <span>
          {billing.status === "trialing"
            ? "Votre essai gratuit est terminé. L'établissement est en lecture seule : Scan Express et la publication de cartes sont suspendus."
            : "Votre abonnement est inactif. L'établissement est en lecture seule."}
          {!canManage && " Contactez le propriétaire de l'établissement."}
        </span>
        {link}
      </div>
    );
  }
  if (billing.status === "past_due") {
    return (
      <div className={styles.billingBanner} role="status">
        <span>Le dernier paiement a échoué. Mettez à jour votre moyen de paiement pour éviter une interruption.</span>
        {canManage && <Link href="/business/reglages/abonnement">Mettre à jour</Link>}
      </div>
    );
  }
  if (billing.status === "trialing" && daysLeft(billing.trialEndsAt) <= 5) {
    const d = daysLeft(billing.trialEndsAt);
    return (
      <div className={styles.billingBanner} role="status">
        <span>
          Essai gratuit : {d === 0 ? "dernier jour" : `encore ${d} jour${d > 1 ? "s" : ""}`}.
        </span>
        {link}
      </div>
    );
  }
  return null;
}

export default async function BusinessLayout({ children }: { children: React.ReactNode }) {
  const session = await getBusinessSession();
  const { establishment, billing } = session;
  const nav = navFor(session.permissions);
  const trial = billing.status === "trialing" && billing.canOperate;

  return (
    <div className={styles.shell}>
      <aside className={styles.rail}>
        <div className={styles.railInner}>
          <div className={styles.brand}>
            <span className={styles.emblemTile}>
              <Emblem className={styles.emblem} aria-hidden />
            </span>
            <span className={styles.brandText}>
              <Wordmark className={styles.wordmark} role="img" aria-label="Illusive" />
              <span className={styles.brandProduct}>Business</span>
            </span>
          </div>

          <div className={styles.establishment}>
            <p className={styles.establishmentName}>{establishment.name}</p>
            <p className={styles.establishmentMeta}>
              {establishment.city ? `${establishment.city} · ` : ""}Formule {billing.planName}
            </p>
            {trial && <p className={styles.statusBadge}>Essai · {daysLeft(billing.trialEndsAt)} j</p>}
            {session.establishments.length > 1 && (
              <EstablishmentSwitcher
                className={styles.switcher}
                current={establishment.id}
                options={session.establishments}
                action={switchEstablishmentAction}
              />
            )}
          </div>

          <nav aria-label="Navigation principale" className={styles.railNavWrap}>
            <RailNav items={nav} />
          </nav>

          <div className={styles.me}>
            <span className={styles.meName}>
              {session.firstName} {session.lastName}
            </span>
            <span>{ROLE_LABEL[session.role]}</span>
            <form action={logoutAction}>
              <input type="hidden" name="space" value="business" />
              <button type="submit" className={styles.logout}>
                Se déconnecter
              </button>
            </form>
          </div>
        </div>
      </aside>

      <header className={styles.mobileHeader}>
        <span className={styles.emblemTileSmall}>
          <Emblem className={styles.emblem} aria-hidden />
        </span>
        <span className={styles.mobileEstablishment}>
          {establishment.name}
          {trial && <span className={styles.statusBadgeInline}>Essai</span>}
        </span>
        <form action={logoutAction} style={{ marginLeft: "auto" }}>
          <input type="hidden" name="space" value="business" />
          <button type="submit" className={styles.mobileLogout} aria-label="Se déconnecter">
            <LogOut size={20} aria-hidden />
          </button>
        </form>
      </header>

      <div className={styles.content}>
        <BillingBanner session={session} />
        <PageTransition>{children}</PageTransition>
      </div>

      {session.permissions.has("scan") && <ScanExpressButton variant="floating" />}
      <TabBar items={nav} />
    </div>
  );
}
