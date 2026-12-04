import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createCardAction } from "@/app/actions/cards";
import { ActionForm, Field, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { requirePagePermission } from "@/lib/session";
import styles from "../cartes.module.css";

export const metadata: Metadata = { title: "Nouvelle carte" };

export default async function NewCard({ searchParams }: { searchParams: Promise<{ bienvenue?: string }> }) {
  const session = await requirePagePermission("cards.manage");
  const { bienvenue } = await searchParams;

  return (
    <main className={ui.pageNarrow}>
      <header>
        {!bienvenue && (
          <Link href="/business/cartes" className={ui.back}>
            <ChevronLeft size={16} aria-hidden /> Cartes
          </Link>
        )}
        <h1 className={ui.title}>{bienvenue ? `Bienvenue, ${session.firstName}` : "Nouvelle carte"}</h1>
        <p className={ui.subtitle}>
          {bienvenue
            ? `${session.establishment.name} est prêt. Créez votre première carte de fidélité : vous pourrez tout ajuster avant de la publier.`
            : "Choisissez le principe de la carte. Le reste se règle dans l'éditeur, en brouillon."}
        </p>
      </header>

      {!session.billing.canOperate ? (
        <p className={ui.warning}>Votre abonnement est inactif : la création de cartes est suspendue.</p>
      ) : (
        <section className={ui.panel}>
          <ActionForm action={createCardAction}>
            <fieldset className={styles.kinds}>
              <legend className="visually-hidden">Type de carte</legend>
              <label className={styles.kind}>
                <input type="radio" name="kind" value="stamps" defaultChecked />
                <span className={styles.kindTitle}>Carte à tampons</span>
                <span className={ui.small}>Un tampon par passage, une récompense au bout de N tampons. Idéal pour les services et la restauration.</span>
              </label>
              <label className={styles.kind}>
                <input type="radio" name="kind" value="points" />
                <span className={styles.kindTitle}>Carte à points</span>
                <span className={ui.small}>Des points selon le montant dépensé, une récompense à partir d&apos;un seuil. Idéal pour les boutiques.</span>
              </label>
            </fieldset>
            <Field label="Nom de la carte" hint="Visible par vos clients. Modifiable ensuite.">
              <input className={ui.input} name="name" maxLength={40} placeholder="Ex. : Carte café" required />
            </Field>
            <div className={ui.actions}>
              <SubmitButton pending="Création…">Créer et ouvrir l&apos;éditeur</SubmitButton>
            </div>
          </ActionForm>
        </section>
      )}
    </main>
  );
}
