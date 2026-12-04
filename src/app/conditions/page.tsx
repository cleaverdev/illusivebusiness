import type { Metadata } from "next";
import { connection } from "next/server";
import { LegalPage } from "@/components/ui/LegalPage";
import { getSetting } from "@/lib/platform";

export const metadata: Metadata = { title: "Conditions d'utilisation" };

export default async function Terms() {
  // Texte modifiable depuis l'administration : lu à chaque requête, jamais figé au build.
  await connection();
  return <LegalPage title="Conditions d'utilisation" text={await getSetting("legal_terms", "")} />;
}
