import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { CardFace } from "@/components/cards/CardVisuals";
import ui from "@/components/ui/ui.module.css";
import { formatInt } from "@/lib/format";
import { listPrograms } from "@/lib/programs";
import { requirePagePermission } from "@/lib/session";
import styles from "./cartes.module.css";

export const metadata: Metadata = { title: "Cartes" };

const STATUS = {
  published: { label: "Publiée", className: ui.badgeOk },
  draft: { label: "Brouillon", className: ui.badgeWarn },
  archived: { label: "Archivée", className: ui.badgeMuted },
} as const;

export default async function CardsPage() {
  const session = await requirePagePermission("cards.manage");
  const programs = await listPrograms(session.establishment.id);
  const active = programs.filter((p) => p.status !== "archived").length;
  const limit = session.billing.limits.programs;

  return (
    <main className={ui.page}>
      <header className={ui.topBar}>
        <div>
          <h1 className={ui.title}>Cartes de fidélité</h1>
          <p className={ui.subtitle}>
            {active} carte{active > 1 ? "s" : ""} active{active > 1 ? "s" : ""}
            {limit !== null && ` sur ${limit} incluse${limit > 1 ? "s" : ""} dans la formule ${session.billing.planName}`}.
          </p>
        </div>
        {session.billing.canOperate && (limit === null || active < limit) && (
          <Link href="/business/cartes/nouvelle" className={ui.button}>
            <Plus size={18} aria-hidden /> Nouvelle carte
          </Link>
        )}
      </header>

      {programs.length === 0 ? (
        <section className={ui.panel}>
          <div className={ui.empty}>
            <p className={ui.emptyTitle}>Aucune carte pour l&apos;instant</p>
            <p className={ui.emptyText}>
              Créez une carte à tampons ou à points. Vous la concevez en brouillon, puis vous la publiez quand elle est prête.
            </p>
          </div>
        </section>
      ) : (
        <ul className={styles.grid}>
          {programs.map((p) => (
            <li key={p.id}>
              <Link href={`/business/cartes/${p.id}`} className={styles.item}>
                <CardFace
                  compact
                  kind={p.kind}
                  name={p.name}
                  rewardLabel={p.rewardLabel}
                  required={(p.kind === "stamps" ? p.stampsRequired : p.pointsRequired) ?? 0}
                  balance={0}
                  design={p.design}
                  establishmentName={session.establishment.name}
                />
                <span className={styles.meta}>
                  <span className={STATUS[p.status].className}>{STATUS[p.status].label}</span>
                  {p.hasDraft && p.status === "published" && <span className={ui.badgeWarn}>Modifications non publiées</span>}
                  <span className={ui.small}>
                    {formatInt(p.members)} client{p.members > 1 ? "s" : ""}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
