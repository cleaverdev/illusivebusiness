import type { Metadata } from "next";
import { Download } from "lucide-react";
import { OperationsTable } from "@/components/business/OperationsTable";
import { Pager } from "@/components/ui/Pager";
import ui from "@/components/ui/ui.module.css";
import { listOperations } from "@/lib/customers";
import { db } from "@/lib/db";
import { formatInt } from "@/lib/format";
import { requirePagePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Opérations" };

const PAGE = 50;
type SP = { type?: string; employe?: string; du?: string; au?: string; page?: string };

export default async function OperationsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requirePagePermission("operations.read");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ rows, total }, staff] = await Promise.all([
    listOperations(session.establishment.id, { page, pageSize: PAGE, kind: sp.type, staffId: sp.employe, from: sp.du, to: sp.au }),
    db.query(
      `select s.id, u.first_name || ' ' || u.last_name as name from staff_members s join users u on u.id = s.user_id
        where s.establishment_id = $1 order by u.first_name`,
      [session.establishment.id],
    ),
  ]);
  const params = { type: sp.type, employe: sp.employe, du: sp.du, au: sp.au };
  const exportQuery = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();

  return (
    <main className={ui.page}>
      <header className={ui.topBar}>
        <div>
          <h1 className={ui.title}>Opérations</h1>
          <p className={ui.subtitle}>
            {formatInt(total)} opération{total > 1 ? "s" : ""}. Chaque opération est enregistrée avec l&apos;employé, l&apos;heure et la version de la carte.
          </p>
        </div>
        <a href={`/api/business/operations.csv${exportQuery ? `?${exportQuery}` : ""}`} className={ui.buttonSecondary}>
          <Download size={17} aria-hidden /> Exporter (CSV)
        </a>
      </header>

      <form className={ui.toolbar}>
        <label className="visually-hidden" htmlFor="type">Type</label>
        <select id="type" name="type" className={ui.select} defaultValue={sp.type ?? ""}>
          <option value="">Toutes les opérations</option>
          <option value="stamp_add">Tampons</option>
          <option value="points_credit">Points crédités</option>
          <option value="reward_redeem">Récompenses</option>
        </select>
        <label className="visually-hidden" htmlFor="employe">Employé</label>
        <select id="employe" name="employe" className={ui.select} defaultValue={sp.employe ?? ""}>
          <option value="">Toute l&apos;équipe</option>
          {staff.rows.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <label className="visually-hidden" htmlFor="du">Du</label>
        <input id="du" type="date" name="du" className={ui.input} defaultValue={sp.du} style={{ minWidth: 0 }} />
        <label className="visually-hidden" htmlFor="au">Au</label>
        <input id="au" type="date" name="au" className={ui.input} defaultValue={sp.au} style={{ minWidth: 0 }} />
        <button type="submit" className={ui.buttonSecondary}>
          Filtrer
        </button>
      </form>

      <section className={ui.panel}>
        {rows.length === 0 ? (
          <div className={ui.empty}>
            <p className={ui.emptyTitle}>Aucune opération</p>
            <p className={ui.emptyText}>Les passages validés avec Scan Express apparaissent ici.</p>
          </div>
        ) : (
          <OperationsTable rows={rows} />
        )}
        <Pager page={page} total={total} pageSize={PAGE} basePath="/business/operations" params={params} />
      </section>
    </main>
  );
}
