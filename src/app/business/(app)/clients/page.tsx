import type { Metadata } from "next";
import Link from "next/link";
import { Pager } from "@/components/ui/Pager";
import ui from "@/components/ui/ui.module.css";
import { listCustomers, PAGE_SIZE, type CustomerFilter } from "@/lib/customers";
import { formatInt, formatWhen } from "@/lib/format";
import { requirePagePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Clients" };

const FILTERS: { value: CustomerFilter; label: string }[] = [
  { value: "all", label: "Tous" },
  { value: "recompense", label: "Récompense disponible" },
  { value: "nouveaux", label: "Nouveaux (30 jours)" },
  { value: "inactifs", label: "Sans visite depuis 60 jours" },
];

type SP = { q?: string; filtre?: string; page?: string };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requirePagePermission("customers.read");
  const sp = await searchParams;
  const filter = (FILTERS.find((f) => f.value === sp.filtre)?.value ?? "all") as CustomerFilter;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total } = await listCustomers(session.establishment.id, { q: sp.q, filter, page });

  return (
    <main className={ui.page}>
      <header className={ui.topBar}>
        <div>
          <h1 className={ui.title}>Clients</h1>
          <p className={ui.subtitle}>
            {formatInt(total)} client{total > 1 ? "s" : ""}
            {filter !== "all" || sp.q ? " correspondant à la recherche" : " inscrits à vos cartes"}.
          </p>
        </div>
      </header>

      <form className={ui.toolbar} role="search">
        <label className="visually-hidden" htmlFor="q">
          Rechercher un client
        </label>
        <input id="q" className={ui.input} name="q" defaultValue={sp.q} placeholder="Nom ou e-mail" type="search" />
        <label className="visually-hidden" htmlFor="filtre">
          Filtre
        </label>
        <select id="filtre" className={ui.select} name="filtre" defaultValue={filter}>
          {FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <button type="submit" className={ui.buttonSecondary}>
          Filtrer
        </button>
      </form>

      <section className={ui.panel}>
        {rows.length === 0 ? (
          <div className={ui.empty}>
            <p className={ui.emptyTitle}>{total === 0 && !sp.q && filter === "all" ? "Aucun client inscrit" : "Aucun résultat"}</p>
            <p className={ui.emptyText}>
              {total === 0 && !sp.q && filter === "all"
                ? "Vos clients s'inscrivent en scannant l'affiche de votre établissement (Réglages → Inscription des clients)."
                : "Modifiez la recherche ou le filtre."}
            </p>
          </div>
        ) : (
          <div className={ui.tableWrap}>
            <table className={ui.table}>
              <thead>
                <tr>
                  <th scope="col">Client</th>
                  <th scope="col" className={ui.hideMobile}>E-mail</th>
                  <th scope="col">Visites</th>
                  <th scope="col">Dernière visite</th>
                  <th scope="col" className={ui.hideMobile}>Cartes</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/business/clients/${c.id}`}>{c.name}</Link>{" "}
                      {c.rewardReady && <span className={ui.badgeOk}>Récompense</span>}
                    </td>
                    <td className={ui.hideMobile}>{c.email}</td>
                    <td>{formatInt(c.visits)}</td>
                    <td>{c.lastVisitAt ? formatWhen(c.lastVisitAt) : "—"}</td>
                    <td className={ui.hideMobile}>{c.cards}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} total={total} pageSize={PAGE_SIZE} basePath="/business/clients" params={{ q: sp.q, filtre: filter === "all" ? undefined : filter }} />
      </section>
    </main>
  );
}
