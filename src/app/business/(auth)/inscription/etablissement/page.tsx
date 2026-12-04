import type { Metadata } from "next";
import { logoutAction } from "@/app/actions/auth";
import { AuthShell } from "@/components/ui/AuthShell";
import styles from "@/components/ui/ui.module.css";
import { requireUser } from "@/lib/auth";
import { trialSettings } from "@/lib/platform";
import { BusinessSignupForm } from "../SignupForm";

export const metadata: Metadata = { title: "Ouvrir un établissement" };

export default async function NewEstablishment() {
  const user = await requireUser("/business/connexion");
  const trial = await trialSettings();
  return (
    <AuthShell
      space="Business"
      sideTitle="Ouvrez l'espace de votre commerce."
      sideText="Votre compte Illusive sert aussi à gérer votre établissement."
      title="Votre commerce"
      text={`Connecté en tant que ${user.firstName} ${user.lastName} (${user.email}).`}
      footer={
        <form action={logoutAction}>
          <input type="hidden" name="space" value="business" />
          <button type="submit" className={styles.buttonGhost}>
            Utiliser un autre compte
          </button>
        </form>
      }
    >
      <BusinessSignupForm withAccount={false} trialDays={trial.days} />
    </AuthShell>
  );
}
