import type { Metadata } from "next";
import { saveLegalAction } from "@/app/actions/admin";
import { ActionForm, Field, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { getSetting } from "@/lib/platform";

export const metadata: Metadata = { title: "Documents légaux" };

export default async function LegalAdmin() {
  const [terms, privacy] = await Promise.all([getSetting("legal_terms", ""), getSetting("legal_privacy", "")]);
  return (
    <main className={ui.page}>
      <header>
        <h1 className={ui.title}>Documents légaux</h1>
        <p className={ui.subtitle}>Publiés sur /conditions et /confidentialite, acceptés à chaque inscription. Texte brut, paragraphes séparés par une ligne vide.</p>
      </header>
      <section className={ui.panel}>
        <ActionForm action={saveLegalAction}>
          <Field label="Conditions d'utilisation">
            <textarea className={ui.textarea} name="terms" defaultValue={terms} style={{ minHeight: 260 }} />
          </Field>
          <Field label="Politique de confidentialité">
            <textarea className={ui.textarea} name="privacy" defaultValue={privacy} style={{ minHeight: 260 }} />
          </Field>
          <div className={ui.actions}>
            <SubmitButton>Publier</SubmitButton>
          </div>
        </ActionForm>
      </section>
    </main>
  );
}
