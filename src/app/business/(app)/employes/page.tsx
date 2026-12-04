import type { Metadata } from "next";
import { revokeInvitationAction, updateStaffAction } from "@/app/actions/staff";
import { ActionForm, SubmitButton } from "@/components/ui/Form";
import ui from "@/components/ui/ui.module.css";
import { db } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { ALL_PERMISSIONS, PERMISSION_LABEL, requirePagePermission, type Permission } from "@/lib/session";
import { InviteForm, PermissionChecks } from "./InviteForm";

export const metadata: Metadata = { title: "Équipe" };

const ROLE = { owner: "Propriétaire", manager: "Responsable", employee: "Employé" } as const;
const LABELS = ALL_PERMISSIONS.filter((p) => p !== "staff.manage" && p !== "settings.manage").map(
  (p) => [p, PERMISSION_LABEL[p]] as [Permission, string],
);

export default async function StaffPage() {
  const session = await requirePagePermission("staff.manage");
  const [members, invites] = await Promise.all([
    db.query(
      `select s.id, s.role, s.permissions, s.active, s.created_at, u.first_name || ' ' || u.last_name as name, u.email::text as email,
              (select max(t.created_at) from transactions t where t.staff_member_id = s.id) as last_op
         from staff_members s join users u on u.id = s.user_id
        where s.establishment_id = $1
        order by s.active desc, case s.role when 'owner' then 0 when 'manager' then 1 else 2 end, u.first_name`,
      [session.establishment.id],
    ),
    db.query(
      `select id, email::text, role, expires_at from staff_invitations
        where establishment_id = $1 and accepted_at is null and revoked_at is null and expires_at > now()
        order by created_at desc`,
      [session.establishment.id],
    ),
  ]);
  const limit = session.billing.limits.staff;

  return (
    <main className={ui.page}>
      <header className={ui.topBar}>
        <div>
          <h1 className={ui.title}>Équipe</h1>
          <p className={ui.subtitle}>
            Chaque membre utilise son propre compte : toutes les opérations sont signées.
            {limit !== null && ` Formule ${session.billing.planName} : ${limit} membres au maximum.`}
          </p>
        </div>
      </header>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
          Membres
        </h2>
        <div className={ui.form}>
          {members.rows.map((m) => (
            <details key={m.id} style={{ borderTop: "1px solid var(--rule)", paddingTop: 12 }}>
              <summary style={{ cursor: m.role === "owner" ? "default" : "pointer", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
                <strong>{m.name}</strong>
                <span className={ui.small}>{m.email}</span>
                <span className={m.active ? ui.badge : ui.badgeMuted}>{m.active ? ROLE[m.role as keyof typeof ROLE] : "Accès retiré"}</span>
                <span className={ui.small}>{m.last_op ? `Dernière opération ${formatWhen(m.last_op.toISOString())}` : "Aucune opération"}</span>
              </summary>
              {m.role !== "owner" && (
                <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
                  {m.active && (
                    <ActionForm action={updateStaffAction}>
                      <input type="hidden" name="staffId" value={m.id} />
                      <input type="hidden" name="intent" value="update" />
                      <select className={ui.select} name="role" defaultValue={m.role} aria-label="Rôle" style={{ maxWidth: 240 }}>
                        <option value="employee">Employé</option>
                        <option value="manager">Responsable</option>
                      </select>
                      <PermissionChecks labels={LABELS} value={m.permissions} />
                      <div className={ui.actions}>
                        <SubmitButton variant="buttonSecondary">Enregistrer les droits</SubmitButton>
                      </div>
                    </ActionForm>
                  )}
                  <ActionForm action={updateStaffAction}>
                    <input type="hidden" name="staffId" value={m.id} />
                    <input type="hidden" name="intent" value={m.active ? "deactivate" : "reactivate"} />
                    <div className={ui.actions}>
                      <SubmitButton variant={m.active ? "buttonDanger" : "buttonSecondary"}>{m.active ? "Retirer l'accès" : "Rétablir l'accès"}</SubmitButton>
                    </div>
                  </ActionForm>
                </div>
              )}
            </details>
          ))}
        </div>
      </section>

      {invites.rows.length > 0 && (
        <section className={ui.panel}>
          <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
            Invitations en attente
          </h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {invites.rows.map((i) => (
              <li key={i.id} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
                <span>
                  {i.email} · {ROLE[i.role as keyof typeof ROLE]} <span className={ui.small}>· expire {formatWhen(i.expires_at.toISOString())}</span>
                </span>
                <ActionForm action={revokeInvitationAction} className={ui.actions}>
                  <input type="hidden" name="id" value={i.id} />
                  <SubmitButton variant="buttonDanger">Annuler</SubmitButton>
                </ActionForm>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={ui.panel}>
        <h2 className={ui.panelTitle} style={{ marginBottom: 12 }}>
          Inviter un membre
        </h2>
        {session.billing.canOperate ? <InviteForm labels={LABELS} /> : <p className={ui.warning}>Abonnement inactif : les invitations sont suspendues.</p>}
      </section>
    </main>
  );
}
