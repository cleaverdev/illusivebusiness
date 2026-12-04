"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/ui/Form";
import { audit } from "@/lib/audit";
import { EMAIL_RE } from "@/lib/auth";
import { randomToken, sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { appUrl, clientIp } from "@/lib/request";
import { ALL_PERMISSIONS, PermissionError, requirePermission, type Permission } from "@/lib/session";

export type InviteState = (FormState & { link?: string }) | null;

const EMPLOYEE_PERMISSIONS = ALL_PERMISSIONS.filter((p) => p !== "staff.manage" && p !== "settings.manage");

function permissionsFrom(fd: FormData): Permission[] {
  // Scan Express fait toujours partie des droits d'un employé.
  const chosen = ["scan", ...fd.getAll("permissions").map(String)] as Permission[];
  return EMPLOYEE_PERMISSIONS.filter((p) => chosen.includes(p));
}

async function staffCount(establishmentId: string) {
  const { rows } = await db.query(
    `select (select count(*) from staff_members where establishment_id = $1 and active)
          + (select count(*) from staff_invitations where establishment_id = $1 and accepted_at is null and revoked_at is null and expires_at > now()) as n`,
    [establishmentId],
  );
  return Number(rows[0].n);
}

export async function inviteStaffAction(_: InviteState, fd: FormData): Promise<InviteState> {
  try {
    const session = await requirePermission("staff.manage", { operate: true });
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return { error: "Adresse e-mail invalide." };
    const role = fd.get("role") === "manager" ? "manager" : "employee";
    const permissions = role === "manager" ? [] : permissionsFrom(fd);

    const limit = session.billing.limits.staff;
    if (limit !== null && (await staffCount(session.establishment.id)) >= limit) {
      return { error: `Votre formule ${session.billing.planName} permet ${limit} membre(s) d'équipe.` };
    }
    const { rows: existing } = await db.query(
      `select 1 from staff_members s join users u on u.id = s.user_id
        where s.establishment_id = $1 and u.email = $2 and s.active`,
      [session.establishment.id, email],
    );
    if (existing[0]) return { error: "Cette personne fait déjà partie de l'équipe." };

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
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "staff.invite", details: { email, role, permissions }, ip: await clientIp() });
    revalidatePath("/business/employes");
    return {
      success: `Invitation créée pour ${email}. Transmettez-lui ce lien, valable 7 jours :`,
      link: `${await appUrl()}/business/invitation/${token}`,
    };
  } catch (e) {
    if (e instanceof PermissionError) return { error: e.message };
    throw e;
  }
}

export async function revokeInvitationAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const session = await requirePermission("staff.manage");
    await db.query(
      "update staff_invitations set revoked_at = now() where id = $1 and establishment_id = $2 and accepted_at is null",
      [String(fd.get("id")), session.establishment.id],
    );
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "staff.invite_revoke" });
    revalidatePath("/business/employes");
    return { success: "Invitation annulée." };
  } catch (e) {
    if (e instanceof PermissionError) return { error: e.message };
    throw e;
  }
}

export async function updateStaffAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const session = await requirePermission("staff.manage");
    const staffId = String(fd.get("staffId"));
    const { rows } = await db.query("select role from staff_members where id = $1 and establishment_id = $2", [staffId, session.establishment.id]);
    if (!rows[0]) return { error: "Membre introuvable." };
    if (rows[0].role === "owner") return { error: "Les droits du propriétaire ne se modifient pas." };

    const intent = String(fd.get("intent"));
    if (intent === "deactivate" || intent === "reactivate") {
      await db.query("update staff_members set active = $3 where id = $1 and establishment_id = $2", [staffId, session.establishment.id, intent === "reactivate"]);
      if (intent === "deactivate") {
        // Coupe immédiatement les sessions ouvertes de cette personne sur cet établissement via le contrôle d'accès.
        await db.query("delete from scan_intents where staff_member_id = $1 and completed_at is null", [staffId]);
      }
      await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: `staff.${intent}`, details: { staffId } });
      revalidatePath("/business/employes");
      return { success: intent === "deactivate" ? "Accès retiré. L'historique de ses opérations est conservé." : "Accès rétabli." };
    }

    const role = fd.get("role") === "manager" ? "manager" : "employee";
    const permissions = role === "manager" ? [] : permissionsFrom(fd);
    await db.query("update staff_members set role = $3, permissions = $4 where id = $1 and establishment_id = $2", [staffId, session.establishment.id, role, permissions]);
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "staff.update", details: { staffId, role, permissions } });
    revalidatePath("/business/employes");
    return { success: "Droits enregistrés." };
  } catch (e) {
    if (e instanceof PermissionError) return { error: e.message };
    throw e;
  }
}
