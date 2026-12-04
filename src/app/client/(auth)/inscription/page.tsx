import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/ui/AuthShell";
import { getCurrentUser, safeNext } from "@/lib/auth";
import styles from "@/components/ui/ui.module.css";
import { ClientSignupForm } from "./ClientSignupForm";

export const metadata: Metadata = { title: "Créer mon compte" };

export default async function ClientSignup({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const { suite } = await searchParams;
  if (await getCurrentUser()) redirect(safeNext(suite, "/client"));
  return (
    <AuthShell
      space="Client"
      sideTitle="Toutes vos cartes de fidélité, au même endroit."
      sideText="Gratuit pour vous. Vos données ne sont partagées qu'avec les commerces dont vous ajoutez la carte."
      title="Créer mon compte"
      footer={
        <>
          Déjà un compte ?{" "}
          <Link href={suite ? `/client/connexion?suite=${encodeURIComponent(suite)}` : "/client/connexion"} className={styles.link}>
            Se connecter
          </Link>
        </>
      }
    >
      <ClientSignupForm next={suite} />
    </AuthShell>
  );
}
