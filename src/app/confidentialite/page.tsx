import type { Metadata } from "next";
import { connection } from "next/server";
import { LegalPage } from "@/components/ui/LegalPage";
import { getSetting } from "@/lib/platform";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default async function Privacy() {
  // Texte modifiable depuis l'administration : lu à chaque requête, jamais figé au build.
  await connection();
  return <LegalPage title="Politique de confidentialité" text={await getSetting("legal_privacy", "")} />;
}
