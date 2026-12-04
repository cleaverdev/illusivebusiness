"use client";

import { useActionState, useState } from "react";
import { inviteStaffAction } from "@/app/actions/staff";
import { Field, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import type { Permission } from "@/lib/session";

export function PermissionChecks({ labels, value }: { labels: [Permission, string][]; value: Permission[] }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 8 }}>
      <legend className={ui.label} style={{ marginBottom: 8 }}>
        Droits
      </legend>
      {labels.map(([p, label]) => (
        <label key={p} className={ui.check}>
          <input type="checkbox" name="permissions" value={p} defaultChecked={value.includes(p)} disabled={p === "scan"} />
          <span>
            {label}
            {p === "scan" && <span className={ui.small}> (toujours inclus)</span>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function InviteForm({ labels }: { labels: [Permission, string][] }) {
  const [state, action] = useActionState(inviteStaffAction, null);
  const [role, setRole] = useState("employee");
  const [copied, setCopied] = useState(false);

  return (
    <form action={action} className={ui.form}>
      {state?.error && <p className={ui.error} role="alert">{state.error}</p>}
      {state?.success && (
        <div className={ui.success} role="status">
          <p>{state.success}</p>
          {state.link && (
            <p style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
              <input className={ui.input} readOnly value={state.link} onFocus={(e) => e.currentTarget.select()} style={{ flex: 1, minWidth: 200 }} />
              <button
                type="button"
                className={ui.buttonSecondary}
                onClick={async () => {
                  await navigator.clipboard.writeText(state.link!);
                  setCopied(true);
                }}
              >
                {copied ? "Copié" : "Copier le lien"}
              </button>
            </p>
          )}
        </div>
      )}
      <div className={ui.row}>
        <Field label="E-mail">
          <input className={ui.input} type="email" name="email" required />
        </Field>
        <Field label="Rôle">
          <select className={ui.select} name="role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="employee">Employé</option>
            <option value="manager">Responsable</option>
          </select>
        </Field>
      </div>
      {role === "employee" ? (
        <PermissionChecks labels={labels} value={["scan"]} />
      ) : (
        <p className={ui.notice}>Un responsable a tous les droits, sauf l&apos;équipe, les réglages et l&apos;abonnement.</p>
      )}
      <div className={ui.actions}>
        <SubmitButton pending="Création…">Créer l&apos;invitation</SubmitButton>
      </div>
    </form>
  );
}
