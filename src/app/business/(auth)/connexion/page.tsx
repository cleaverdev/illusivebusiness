import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/ui/AuthShell";
import { LoginForm } from "@/components/ui/LoginForm";
import styles from "@/components/ui/ui.module.css";

export const metadata: Metadata = { title: "Connexion Business" };

export default async function BusinessLogin({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const { suite } = await searchParams;
  return (
    <AuthShell
      space="Business"
      sideTitle="Votre fidélité, au comptoir."
      sideText="Scannez, validez, suivez vos clients fidèles depuis un seul tableau de bord."
      title="Connexion"
      text="Accédez à l'espace de votre établissement."
      footer={
        <>
          Pas encore de compte ?{" "}
          <Link href="/business/inscription" className={styles.link}>
            Créer mon établissement
          </Link>
        </>
      }
    >
      <LoginForm space="business" next={suite} />
    </AuthShell>
  );
}
