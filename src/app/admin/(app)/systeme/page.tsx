import type { Metadata } from "next";
import ui from "@/components/ui/ui.module.css";
import { stripe } from "@/lib/billing";
import { db } from "@/lib/db";
import { formatInt, formatWhen } from "@/lib/format";
import { certificateDaysLeft, walletStatus } from "@/lib/wallet/config";

export const metadata: Metadata = { title: "Système" };

export default async function SystemPage() {
  const wallet = walletStatus();
  const [counts, logs, audits] = await Promise.all([
    db.query(
      `select (select count(*)::int from users) as users, (select count(*)::int from merchants) as merchants,
              (select count(*)::int from memberships) as memberships, (select count(*)::int from transactions) as transactions,
              (select count(*)::int from wallet_registrations) as wallet_regs,
              (select count(*)::int from audit_log where action = 'scan.rejected' and created_at > now() - interval '24 hours') as rejected`,
    ),
    db.query("select message, created_at from wallet_logs order by created_at desc limit 20"),
    db.query(
      `select a.action, a.created_at, a.details, u.email::text as email from audit_log a left join users u on u.id = a.user_id
        order by a.created_at desc limit 40`,
    ),
  ]);
  const c = counts.rows[0];
  const daysLeft = certificateDaysLeft();

  return (
    <main className={ui.page}>
      <h1 className={ui.title}>Système</h1>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 10 }}>
          Apple Wallet
        </h2>
        {wallet.state === "ready" ? (
          <p className={daysLeft! < 30 ? ui.warning : ui.success}>
            Configuré pour {wallet.config.passTypeId}. Certificat valable jusqu&apos;au {formatWhen(wallet.config.certificateExpiresAt.toISOString())}
            {daysLeft! < 30 && ` : renouvelez-le dans les ${daysLeft} jours`}.
          </p>
        ) : wallet.state === "missing" ? (
          <p className={ui.warning}>Non configuré. Variables manquantes : {wallet.missing.join(", ")}.</p>
        ) : wallet.state === "expired" ? (
          <p className={ui.error}>Certificat expiré le {formatWhen(wallet.expiredAt.toISOString())}. Les pass ne peuvent plus être générés ni mis à jour.</p>
        ) : (
          <p className={ui.error}>Configuration invalide : {wallet.error}</p>
        )}
        <p className={ui.small} style={{ marginTop: 8 }}>
          {formatInt(c.wallet_regs)} pass enregistré(s) sur des appareils.
        </p>
      </section>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 10 }}>
          Paiement
        </h2>
        <p className={stripe() ? ui.success : ui.warning}>
          {stripe()
            ? process.env.STRIPE_WEBHOOK_SECRET
              ? "Stripe configuré, webhook actif."
              : "Stripe configuré, mais STRIPE_WEBHOOK_SECRET manque : les abonnements ne seront pas synchronisés."
            : "Stripe non configuré (STRIPE_SECRET_KEY)."}
        </p>
      </section>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 10 }}>
          Volumes
        </h2>
        <p>
          {formatInt(c.users)} comptes · {formatInt(c.merchants)} commerçants · {formatInt(c.memberships)} cartes clients · {formatInt(c.transactions)} opérations ·{" "}
          {formatInt(c.rejected)} scans refusés (24 h)
        </p>
      </section>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 10 }}>
          Journal d&apos;audit
        </h2>
        <div className={ui.tableWrap}>
          <table className={ui.table}>
            <tbody>
              {audits.rows.map((a, i) => (
                <tr key={i}>
                  <td style={{ whiteSpace: "nowrap" }}>{formatWhen(a.created_at.toISOString())}</td>
                  <td>{a.action}</td>
                  <td className={ui.small}>{a.email ?? "—"}</td>
                  <td className={ui.small}>{JSON.stringify(a.details).slice(0, 120)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {logs.rows.length > 0 && (
        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 10 }}>
            Journaux Wallet
          </h2>
          <ul className={ui.small}>
            {logs.rows.map((l, i) => (
              <li key={i}>
                {formatWhen(l.created_at.toISOString())} · {l.message}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
