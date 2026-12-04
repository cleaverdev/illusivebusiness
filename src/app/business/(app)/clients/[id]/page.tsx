import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { OperationsTable } from "@/components/business/OperationsTable";
import { StripeGauge } from "@/components/business/StripeGauge";
import ui from "@/components/ui/ui.module.css";
import { getCustomer } from "@/lib/customers";
import { formatWhen } from "@/lib/format";
import { requirePagePermission } from "@/lib/session";

export const metadata: Metadata = { title: "Fiche client" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requirePagePermission("customers.read");
  const { id } = await params;
  const customer = await getCustomer(session.establishment.id, id);
  if (!customer) notFound();
  const canSeeOps = session.permissions.has("operations.read");

  return (
    <main className={ui.page}>
      <header>
        <Link href="/business/clients" className={ui.back}>
          <ChevronLeft size={16} aria-hidden /> Clients
        </Link>
        <h1 className={ui.title}>{customer.name}</h1>
        <p className={ui.subtitle}>
          {customer.email}
          {customer.phone && ` · ${customer.phone}`}
        </p>
      </header>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
          Cartes
        </h2>
        <div className={ui.tableWrap}>
          <table className={ui.table}>
            <thead>
              <tr>
                <th scope="col">Carte</th>
                <th scope="col">Progression</th>
                <th scope="col" className={ui.hideMobile}>Inscription</th>
                <th scope="col">Dernière visite</th>
              </tr>
            </thead>
            <tbody>
              {customer.memberships.map((m) => (
                <tr key={m.id}>
                  <td>
                    {m.programName}{" "}
                    {m.revokedAt ? (
                      <span className={ui.badgeMuted}>Retirée par le client</span>
                    ) : m.programStatus === "archived" ? (
                      <span className={ui.badgeMuted}>Archivée</span>
                    ) : m.balance >= m.required ? (
                      <span className={ui.badgeOk}>Récompense disponible</span>
                    ) : null}
                  </td>
                  <td>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                      <StripeGauge value={m.balance} total={m.required} size={22} />
                      {m.balance} / {m.required} {m.kind === "stamps" ? "tampons" : "points"}
                    </span>
                  </td>
                  <td className={ui.hideMobile}>{formatWhen(m.joinedAt)}</td>
                  <td>{m.lastVisitAt ? formatWhen(m.lastVisitAt) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={ui.small} style={{ marginTop: 12 }}>
          Les soldes ne se modifient qu&apos;avec Scan Express, en présence du client.
        </p>
      </section>

      {canSeeOps && (
        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
            Historique
          </h2>
          {customer.history.length === 0 ? (
            <p className={ui.muted}>Aucune opération pour l&apos;instant.</p>
          ) : (
            <OperationsTable rows={customer.history} showCustomer={false} />
          )}
        </section>
      )}
    </main>
  );
}
