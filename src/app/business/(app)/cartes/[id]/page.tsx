import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { archiveCardAction, discardDraftAction, duplicateCardAction } from "@/app/actions/cards";
import { ActionForm, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { formatInt, formatWhen } from "@/lib/format";
import { getProgram } from "@/lib/programs";
import { requirePagePermission } from "@/lib/session";
import styles from "../cartes.module.css";
import { CardEditor } from "./CardEditor";

export const metadata: Metadata = { title: "Éditeur de carte" };

export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePagePermission("cards.manage");
  const { id } = await params;
  const program = await getProgram(session.establishment.id, id);
  if (!program) notFound();

  const current = program.draft ?? program.published!;
  const archived = program.status === "archived";

  return (
    <main className={ui.page}>
      <header className={ui.topBar}>
        <div>
          <Link href="/business/cartes" className={ui.back}>
            <ChevronLeft size={16} aria-hidden /> Cartes
          </Link>
          <h1 className={ui.title}>{current.name}</h1>
          <p className={ui.subtitle}>
            Carte {program.kind === "stamps" ? "à tampons" : "à points"} ·{" "}
            {archived ? "archivée" : program.published ? `publiée (version ${program.published.version})` : "brouillon jamais publié"} ·{" "}
            {formatInt(program.members)} client{program.members > 1 ? "s" : ""}
          </p>
        </div>
      </header>

      {archived ? (
        <p className={ui.notice}>
          Cette carte est archivée : plus d&apos;inscriptions ni de passages. Les clients la conservent dans leur portefeuille avec leur historique. Restaurez-la pour la modifier.
        </p>
      ) : (
        <CardEditor
          key={current.id + current.updatedAt}
          programId={program.id}
          kind={program.kind}
          initial={current}
          establishmentName={session.establishment.name}
          isPublished={!!program.published}
          hasDraft={!!program.draft && !!program.published}
          canOperate={session.billing.canOperate}
        />
      )}

      <section className={ui.panel}>
        <h2 className={styles.sectionTitle}>Gestion</h2>
        <div className={styles.manage}>
          {program.draft && program.published && !archived && (
            <ActionForm action={discardDraftAction} className={ui.actions}>
              <input type="hidden" name="programId" value={program.id} />
              <SubmitButton variant="buttonSecondary">Abandonner le brouillon</SubmitButton>
            </ActionForm>
          )}
          {session.billing.canOperate && (
            <ActionForm action={duplicateCardAction} className={ui.actions}>
              <input type="hidden" name="programId" value={program.id} />
              <SubmitButton variant="buttonSecondary" pending="Duplication…">
                Dupliquer
              </SubmitButton>
            </ActionForm>
          )}
          <ActionForm action={archiveCardAction} className={ui.actions}>
            <input type="hidden" name="programId" value={program.id} />
            <input type="hidden" name="archived" value={archived ? "0" : "1"} />
            <SubmitButton variant={archived ? "button" : "buttonDanger"}>{archived ? "Restaurer la carte" : "Archiver la carte"}</SubmitButton>
          </ActionForm>
        </div>
      </section>

      {program.history.length > 0 && (
        <section className={ui.panel}>
          <h2 className={styles.sectionTitle}>Versions publiées</h2>
          <ul className={styles.history}>
            {program.history.map((h) => (
              <li key={h.version}>
                <span>
                  Version {h.version} · {h.name}
                </span>
                <span className={ui.small}>{formatWhen(h.publishedAt)}</span>
              </li>
            ))}
          </ul>
          <p className={ui.small} style={{ marginTop: 10 }}>
            Chaque passage reste rattaché à la version en vigueur au moment de l&apos;opération.
          </p>
        </section>
      )}
    </main>
  );
}
