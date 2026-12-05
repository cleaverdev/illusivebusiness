import "server-only";
import { audit } from "./audit";
import { EMAIL_RE } from "./auth";
import { randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { ALL_PERMISSIONS, type BusinessSession, type Permission } from "./session";

/**
 * Équipe d'un établissement : membres, invitations, droits. Utilisé par le site (actions) et par l'app
 * (API) : les mêmes règles s'appliquent partout. Le contrôle du droit « staff.manage » est fait par l'appelant.
 */
export class StaffError extends Error {}

export const EMPLOYEE_PERMISSIONS = ALL_PERMISSIONS.filter((p) => p !== "staff.manage" && p !== "settings.manage");

/** Droits d'un employé : Scan Express en fait toujours partie, le reste parmi les droits autorisés. */
export function employeePermissions(chosen: string[]): Permission[] {
  const set = new Set(["scan", ...chosen]);
  return EMPLOYEE_PERMISSIONS.filter((p) => set.has(p));
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: "owner" | "manager" | "employee";
  permissions: Permission[];
  active: boolean;
  lastOperationAt: string | null;
}

export interface TeamInvitation {
  id: string;
  email: string;
  role: "manager" | "employee";
  expiresAt: string;
}

export async function listTeam(establishmentId: string): Promise<{ members: TeamMember[]; invitations: TeamInvitation[] }> {
  const [members, invites] = await Promise.all([
    db.query(
      `select s.id, s.role, s.permissions, s.active, u.first_name || ' ' || u.last_name as name, u.email::text as email,
              (select max(t.created_at) from transactions t where t.staff_member_id = s.id) as last_op
         from staff_members s join users u on u.id = s.user_id
        where s.establishment_id = $1
        order by s.active desc, case s.role when 'owner' then 0 when 'manager' then 1 else 2 end, u.first_name`,
      [establishmentId],
    ),
    db.query(
      `select id, email::text, role, expires_at from staff_invitations
        where establishment_id = $1 and accepted_at is null and revoked_at is null and expires_at > now()
        order by created_at desc`,
      [establishmentId],
    ),
  ]);
  return {
    members: members.rows.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      role: m.role,
      permissions: m.permissions ?? [],
      active: m.active,
      lastOperationAt: m.last_op?.toISOString() ?? null,
    })),
    invitations: invites.rows.map((i) => ({ id: i.id, email: i.email, role: i.role, expiresAt: i.expires_at.toISOString() })),
  };
}

async function staffCount(establishmentId: string) {
  const { rows } = await db.query(
    `select (select count(*) from staff_members where establishment_id = $1 and active)
          + (select count(*) from staff_invitations where establishment_id = $1 and accepted_at is null and revoked_at is null and expires_at > now()) as n`,
    [establishmentId],
  );
  return Number(rows[0].n);
}

/** Crée une invitation valable 7 jours et renvoie son jeton (à transmettre dans le lien, jamais stocké en clair). */
export async function inviteStaff(
  session: BusinessSession,
  input: { email: string; role: string; permissions: string[] },
  ip?: string | null,
): Promise<{ email: string; token: string }> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new StaffError("Adresse e-mail invalide.");
  const role = input.role === "manager" ? "manager" : "employee";
  const permissions = role === "manager" ? [] : employeePermissions(input.permissions);

  const limit = session.billing.limits.staff;
  if (limit !== null && (await staffCount(session.establishment.id)) >= limit) {
    throw new StaffError(`Votre compte est limité à ${limit} membre(s) d'équipe.`);
  }
  const { rows: existing } = await db.query(
    `select 1 from staff_members s join users u on u.id = s.user_id
      where s.establishment_id = $1 and u.email = $2 and s.active`,
    [session.establishment.id, email],
  );
  if (existing[0]) throw new StaffError("Cette personne fait déjà partie de l'équipe.");

  const token = randomToken(32);
  await db.query(
    `update staff_invitations set revoked_at = now()
      where establishment_id = $1 and email = $2 and accepted_at is null and revoked_at is null`,
    [session.establishment.id, email],
  );
  await db.query(
    `insert into staff_invitations (establishment_id, email, role, permissions, token_hash, invited_by, expires_at)
     values ($1, $2, $3, $4, $5, $6, now() + interval '7 days')`,
    [session.establishment.id, email, role, permissions, sha256(token), session.staffId],
  );
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "staff.invite", details: { email, role, permissions }, ip });
  return { email, token };
}

export async function revokeInvitation(session: BusinessSession, invitationId: string) {
  if (!/^[0-9a-f-]{36}$/.test(invitationId)) return;
  await db.query(
    "update staff_invitations set revoked_at = now() where id = $1 and establishment_id = $2 and accepted_at is null",
    [invitationId, session.establishment.id],
  );
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "staff.invite_revoke" });
}

/** Modifie le rôle et les droits, ou retire / rétablit l'accès. Le propriétaire n'est jamais modifiable. Renvoie le message à afficher. */
export async function updateStaff(
  session: BusinessSession,
  staffId: string,
  input: { intent: string; role?: string; permissions?: string[] },
): Promise<string> {
  if (!/^[0-9a-f-]{36}$/.test(staffId)) throw new StaffError("Membre introuvable.");
  const { rows } = await db.query("select role from staff_members where id = $1 and establishment_id = $2", [staffId, session.establishment.id]);
  if (!rows[0]) throw new StaffError("Membre introuvable.");
  if (rows[0].role === "owner") throw new StaffError("Les droits du propriétaire ne se modifient pas.");

  if (input.intent === "deactivate" || input.intent === "reactivate") {
    await db.query("update staff_members set active = $3 where id = $1 and establishment_id = $2", [staffId, session.establishment.id, input.intent === "reactivate"]);
    if (input.intent === "deactivate") {
      // Les validations en cours de cette personne sont annulées immédiatement.
      await db.query("delete from scan_intents where staff_member_id = $1 and completed_at is null", [staffId]);
    }
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: `staff.${input.intent}`, details: { staffId } });
    return input.intent === "deactivate" ? "Accès retiré. L'historique de ses opérations est conservé." : "Accès rétabli.";
  }

  const role = input.role === "manager" ? "manager" : "employee";
  const permissions = role === "manager" ? [] : employeePermissions(input.permissions ?? []);
  await db.query("update staff_members set role = $3, permissions = $4 where id = $1 and establishment_id = $2", [staffId, session.establishment.id, role, permissions]);
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "staff.update", details: { staffId, role, permissions } });
  return "Droits enregistrés.";
}
