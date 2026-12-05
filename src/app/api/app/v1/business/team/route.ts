import { businessAuth, businessError } from "@/lib/app-api/business";
import { body, json, str } from "@/lib/app-api/http";
import { appUrl, clientIp } from "@/lib/request";
import { PERMISSION_LABEL } from "@/lib/session";
import { EMPLOYEE_PERMISSIONS, inviteStaff, listTeam } from "@/lib/staff";

/** Équipe de l'établissement : membres, invitations en attente, droits possibles. */
export async function GET(req: Request) {
  const auth = await businessAuth(req, "staff.manage");
  if (!auth.ok) return auth.response;
  const team = await listTeam(auth.session.establishment.id);
  return json({
    ...team,
    permissions: EMPLOYEE_PERMISSIONS.map((p) => ({ id: p, label: PERMISSION_LABEL[p], locked: p === "scan" })),
    limit: auth.session.billing.limits.staff,
    canInvite: auth.session.billing.canOperate,
  });
}

/** Invitation : renvoie le lien à transmettre (valable 7 jours). */
export async function POST(req: Request) {
  const auth = await businessAuth(req, "staff.manage", { operate: true });
  if (!auth.ok) return auth.response;
  const b = await body(req);
  try {
    const { email, token } = await inviteStaff(
      auth.session,
      { email: str(b.email, 200), role: str(b.role, 20), permissions: Array.isArray(b.permissions) ? b.permissions.map(String) : [] },
      await clientIp(),
    );
    return json({ email, link: `${await appUrl()}/business/invitation/${token}` }, 201);
  } catch (e) {
    return businessError(e);
  }
}
