import type { Metadata } from "next";
import { savePlanAction, saveTrialAction } from "@/app/actions/admin";
import { ActionForm, Field, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { listPlans, trialSettings, type Plan } from "@/lib/platform";
import styles from "./admin.module.css";

export const metadata: Metadata = { title: "Administration" };

function PlanForm({ plan }: { plan?: Plan }) {
  const n = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));
  return (
    <ActionForm action={savePlanAction}>
      <div className={ui.row}>
        <Field label="Code" hint="Identifiant technique, non modifiable ensuite.">
          <input className={ui.input} name="code" defaultValue={plan?.code} readOnly={!!plan} required />
        </Field>
        <Field label="Nom">
          <input className={ui.input} name="name" defaultValue={plan?.name} required />
        </Field>
      </div>
      <Field label="Description">
        <input className={ui.input} name="description" defaultValue={plan?.description} />
      </Field>
      <div className={ui.row}>
        <Field label="Prix mensuel HT (€)" hint="0 = sur devis.">
          <input className={ui.input} name="price" inputMode="decimal" defaultValue={plan ? (plan.monthlyPriceCents / 100).toString() : "0"} />
        </Field>
        <Field label="Prix Stripe" hint="price_… (abonnement mensuel).">
          <input className={ui.input} name="stripePriceId" defaultValue={plan?.stripePriceId ?? ""} />
        </Field>
      </div>
      <div className={ui.row}>
        <Field label="Établissements" hint="Vide = illimité">
          <input className={ui.input} name="maxEstablishments" inputMode="numeric" defaultValue={n(plan?.maxEstablishments)} />
        </Field>
        <Field label="Cartes actives">
          <input className={ui.input} name="maxPrograms" inputMode="numeric" defaultValue={n(plan?.maxPrograms)} />
        </Field>
      </div>
      <div className={ui.row}>
        <Field label="Membres d'équipe">
          <input className={ui.input} name="maxStaff" inputMode="numeric" defaultValue={n(plan?.maxStaff)} />
        </Field>
        <Field label="Clients">
          <input className={ui.input} name="maxCustomers" inputMode="numeric" defaultValue={n(plan?.maxCustomers)} />
        </Field>
      </div>
      <div className={ui.row}>
        <Field label="Ordre d'affichage">
          <input className={ui.input} name="sortOrder" inputMode="numeric" defaultValue={n(plan?.sortOrder ?? 0)} />
        </Field>
      </div>
      <label className={ui.check}>
        <input type="checkbox" name="appleWallet" defaultChecked={plan?.appleWallet ?? true} /> Apple Wallet inclus
      </label>
      <label className={ui.check}>
        <input type="checkbox" name="isPublic" defaultChecked={plan?.isPublic ?? true} /> Proposée aux commerçants
      </label>
      <div className={ui.actions}>
        <SubmitButton>{plan ? "Enregistrer" : "Créer la formule"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export default async function AdminHome() {
  const [plans, trial] = await Promise.all([listPlans(), trialSettings()]);
  return (
    <main className={ui.page}>
      <header>
        <h1 className={ui.title}>Formules et essai gratuit</h1>
        <p className={ui.subtitle}>Les limites s&apos;appliquent immédiatement à tous les commerçants de la formule.</p>
      </header>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
          Essai gratuit
        </h2>
        <ActionForm action={saveTrialAction}>
          <div className={ui.row}>
            <Field label="Durée (jours)" hint="0 = pas d'essai.">
              <input className={ui.input} name="days" inputMode="numeric" defaultValue={trial.days} />
            </Field>
            <Field label="Formule pendant l'essai">
              <select className={ui.select} name="plan" defaultValue={trial.plan}>
                {plans.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className={ui.actions}>
            <SubmitButton>Enregistrer</SubmitButton>
          </div>
        </ActionForm>
      </section>

      <div className={styles.planGrid}>
        {plans.map((p) => (
          <section key={p.code} className={ui.panel}>
            <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
              {p.name}
            </h2>
            <PlanForm plan={p} />
          </section>
        ))}
        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
            Nouvelle formule
          </h2>
          <PlanForm />
        </section>
      </div>
    </main>
  );
}
