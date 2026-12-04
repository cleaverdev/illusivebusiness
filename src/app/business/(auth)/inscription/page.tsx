import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/ui/AuthShell";
import styles from "@/components/ui/ui.module.css";
import { getCurrentUser } from "@/lib/auth";
import { trialSettings } from "@/lib/platform";
import { BusinessSignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Créer mon établissement" };

export default async function BusinessSignup() {
  if (await getCurrentUser()) redirect("/business/inscription/etablissement");
  const trial = await trialSettings();
  return (
    <AuthShell
      space="Business"
      sideTitle="Des cartes de fidélité dans le Wallet de vos clients."
      sideText={
        trial.days > 0
          ? `${trial.days} jours d'essai gratuit, sans carte bancaire. Vous choisissez votre formule ensuite.`
          : "Créez votre établissement et votre première carte en quelques minutes."
      }
      title="Créer mon établissement"
      footer={
        <>
          Déjà un compte ?{" "}
          <Link href="/business/connexion" className={styles.link}>
            Se connecter
          </Link>
        </>
      }
    >
      <BusinessSignupForm withAccount trialDays={trial.days} />
    </AuthShell>
  );
}
