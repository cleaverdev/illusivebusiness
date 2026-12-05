import { businessAuth, businessError } from "@/lib/app-api/business";
import { body, json, str } from "@/lib/app-api/http";
import { updateStaff } from "@/lib/staff";

/** Rôle et droits d'un membre, ou retrait / rétablissement de son accès (« intent »). */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await businessAuth(req, "staff.manage");
  if (!auth.ok) return auth.response;
  const b = await body(req);
  try {
    const message = await updateStaff(auth.session, (await params).id, {
      intent: str(b.intent, 20),
      role: str(b.role, 20),
      permissions: Array.isArray(b.permissions) ? b.permissions.map(String) : [],
    });
    return json({ message });
  } catch (e) {
    return businessError(e);
  }
}
