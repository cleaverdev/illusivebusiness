"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/components/ui/Form";
import { appUrl, clientIp } from "@/lib/request";
import { PermissionError, requirePermission } from "@/lib/session";
import { inviteStaff, revokeInvitation, StaffError, updateStaff } from "@/lib/staff";

export type InviteState = (FormState & { link?: string }) | null;

function fail(e: unknown) {
  if (e instanceof PermissionError || e instanceof StaffError) return { error: e.message };
  throw e;
}

export async function inviteStaffAction(_: InviteState, fd: FormData): Promise<InviteState> {
  try {
    const session = await requirePermission("staff.manage", { operate: true });
    const { email, token } = await inviteStaff(
      session,
      { email: String(fd.get("email") ?? ""), role: String(fd.get("role") ?? ""), permissions: fd.getAll("permissions").map(String) },
      await clientIp(),
    );
    revalidatePath("/business/employes");
    return {
      success: `Invitation créée pour ${email}. Transmettez-lui ce lien, valable 7 jours :`,
      link: `${await appUrl()}/business/invitation/${token}`,
    };
  } catch (e) {
    return fail(e);
  }
}

export async function revokeInvitationAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const session = await requirePermission("staff.manage");
    await revokeInvitation(session, String(fd.get("id")));
    revalidatePath("/business/employes");
    return { success: "Invitation annulée." };
  } catch (e) {
    return fail(e);
  }
}

export async function updateStaffAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const session = await requirePermission("staff.manage");
    const message = await updateStaff(session, String(fd.get("staffId")), {
      intent: String(fd.get("intent")),
      role: String(fd.get("role") ?? ""),
      permissions: fd.getAll("permissions").map(String),
    });
    revalidatePath("/business/employes");
    return { success: message };
  } catch (e) {
    return fail(e);
  }
}
