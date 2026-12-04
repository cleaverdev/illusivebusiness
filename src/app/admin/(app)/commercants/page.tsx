import type { Metadata } from "next";
import { updateMerchantAction } from "@/app/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { db } from "@/lib/db";
import { formatInt, formatWhen } from "@/lib/format";
import { listPlans } from "@/lib/platform";

export const metadata: Metadata = { title: "Commerçants" };

const STATUS = ["trialing", "active", "past_due", "canceled", "incomplete", "unpaid"];

export default async function Merchants() {
  const [plans, { rows }] = await Promise.all([
    listPlans(),
    db.query(
      `select m.id, m.name, m.plan_code, m.subscription_status, m.trial_ends_at, m.created_at, m.stripe_customer_id,
              (select count(*)::int from establishments e where e.merchant_id = m.id) as establishments,
              (select count(distinct ms.customer_id)::int from memberships ms join programs p on p.id = ms.program_id
                 join establishments e on e.id = p.establishment_id where e.merchant_id = m.id) as customers,
              (select u.email::text from staff_members s join users u on u.id = s.user_id join establishments e on e.id = s.establishment_id
                where e.merchant_id = m.id and s.role = 'owner' order by s.created_at limit 1) as owner_email
         from merchants m order by m.created_at desc limit 500`,
    ),
  ]);

  return (
    <main className={ui.page}>
      <header>
        <h1 className={ui.title}>Commerçants</h1>
        <p className={ui.subtitle}>{formatInt(rows.length)} commerçant(s). Les abonnements payés sont synchronisés par Stripe ; ajustez ici les contrats manuels.</p>
      </header>
      <section className={ui.panel}>
        <div className={ui.tableWrap}>
          <table className={ui.table}>
            <thead>
              <tr>
                <th scope="col">Commerçant</th>
                <th scope="col">Clients</th>
                <th scope="col">Inscription</th>
                <th scope="col">Formule, statut, fin d&apos;essai</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td>
                    <strong>{m.name}</strong>
                    <br />
                    <span className={ui.small}>
                      {m.owner_email} · {m.establishments} établissement(s){m.stripe_customer_id ? " · Stripe" : ""}
                    </span>
                  </td>
                  <td>{formatInt(m.customers)}</td>
                  <td>{formatWhen(m.created_at.toISOString())}</td>
                  <td>
                    <ActionForm action={updateMerchantAction} className={ui.toolbar}>
                      <input type="hidden" name="merchantId" value={m.id} />
                      <select className={ui.select} name="plan" defaultValue={m.plan_code} aria-label="Formule" style={{ minWidth: 0 }}>
                        {plans.map((p) => (
                          <option key={p.code} value={p.code}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                      <select className={ui.select} name="status" defaultValue={m.subscription_status} aria-label="Statut" style={{ minWidth: 0 }}>
                        {STATUS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <input
                        className={ui.input}
                        type="date"
                        name="trialEndsAt"
                        aria-label="Fin d'essai"
                        defaultValue={m.trial_ends_at ? m.trial_ends_at.toISOString().slice(0, 10) : ""}
                        style={{ minWidth: 0, width: "auto" }}
                      />
                      <SubmitButton variant="buttonSecondary">OK</SubmitButton>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
