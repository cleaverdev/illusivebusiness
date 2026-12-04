import type { Metadata } from "next";
import Link from "next/link";
import { CreditCard, ScanLine } from "lucide-react";
import { PeriodSwitch } from "@/components/business/PeriodSwitch";
import { RecentOperations } from "@/components/business/RecentOperations";
import { RewardsReady } from "@/components/business/RewardsReady";
import { ScanExpressButton } from "@/components/business/ScanExpressButton";
import { StatStrip } from "@/components/business/StatStrip";
import { VisitsChart } from "@/components/business/VisitsChart";
import styles from "@/components/business/dashboard.module.css";
import { getDashboard, parsePeriod } from "@/lib/dashboard";
import { getBusinessSession } from "@/lib/session";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string | string[] }>;
}) {
  const [session, params] = await Promise.all([getBusinessSession(), searchParams]);
  const period = parsePeriod(params.periode);
  const data = await getDashboard(session.establishment.id, period);
  const can = (p: Parameters<typeof session.permissions.has>[0]) => session.permissions.has(p);
  const seesData = can("stats.read") || can("customers.read") || can("operations.read");

  return (
    <main className={styles.page}>
      <header className={styles.topBar}>
        <div>
          <h1 className={styles.title}>Tableau de bord</h1>
          <p className={styles.subtitle}>Bonjour {session.firstName}, voici la fidélité de {session.establishment.name}.</p>
        </div>
        <div className={styles.topActions}>
          {can("stats.read") && data.publishedPrograms > 0 && <PeriodSwitch current={period} />}
          {can("scan") && (
            <span className={styles.scanSlot}>
              <ScanExpressButton variant="bar" />
            </span>
          )}
        </div>
      </header>

      {data.publishedPrograms === 0 ? (
        <section className={styles.onboarding} aria-labelledby="onboarding-title">
          <CreditCard size={28} strokeWidth={2} aria-hidden className={styles.onboardingIcon} />
          <h2 id="onboarding-title" className={styles.onboardingTitle}>
            Publiez votre carte de fidélité
          </h2>
          <p className={styles.onboardingText}>
            {can("cards.manage")
              ? "Choisissez tampons ou points, votre récompense et votre visuel. Vos statistiques apparaîtront ici dès les premières visites validées."
              : "Aucune carte n'est encore publiée pour cet établissement. Le responsable doit la publier avant les premiers passages."}
          </p>
          {can("cards.manage") && (
            <Link href="/business/cartes" className={styles.primaryLink}>
              Créer une carte
            </Link>
          )}
        </section>
      ) : !seesData ? (
        <section className={styles.onboarding} aria-labelledby="scan-title">
          <ScanLine size={28} strokeWidth={2} aria-hidden className={styles.onboardingIcon} />
          <h2 id="scan-title" className={styles.onboardingTitle}>
            Prêt pour les passages
          </h2>
          <p className={styles.onboardingText}>
            Ouvrez Scan Express, scannez la carte du client, vérifiez son nom et son solde, puis validez. Rien
            n&apos;est enregistré avant votre validation.
          </p>
          <ScanExpressButton variant="bar" />
        </section>
      ) : (
        <>
          {can("stats.read") && <StatStrip data={data} />}

          <div className={styles.split}>
            {can("stats.read") && <VisitsChart days={data.dailyVisits} />}
            {can("customers.read") && <RewardsReady count={data.rewardsReadyCount} items={data.rewardsReady} />}
          </div>

          {can("operations.read") && <RecentOperations operations={data.recentOperations} />}
        </>
      )}
    </main>
  );
}
