import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/ui/AuthShell";
import { LoginForm } from "@/components/ui/LoginForm";
import styles from "@/components/ui/ui.module.css";

export const metadata: Metadata = { title: "Connexion" };

export default async function ClientLogin({ searchParams }: { searchParams: Promise<{ suite?: string; motdepasse?: string }> }) {
  const { suite, motdepasse } = await searchParams;
  return (
    <AuthShell
      space="Client"
      sideTitle="Toutes vos cartes de fidélité, au même endroit."
      sideText="Un seul compte pour les cartes de tous vos commerces préférés, dans Apple Wallet."
      title="Connexion"
      text="Retrouvez vos cartes de fidélité."
      footer={
        <>
          Pas encore de compte ?{" "}
          <Link href={suite ? `/client/inscription?suite=${encodeURIComponent(suite)}` : "/client/inscription"} className={styles.link}>
            Créer mon compte
          </Link>
        </>
      }
    >
      {motdepasse && <p className={styles.success} style={{ marginBottom: 16 }}>Mot de passe modifié. Reconnectez-vous.</p>}
      <LoginForm space="client" next={suite} />
    </AuthShell>
  );
}
