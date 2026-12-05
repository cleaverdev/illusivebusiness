import { businessAuth } from "@/lib/app-api/business";
import { json } from "@/lib/app-api/http";
import { revokeInvitation } from "@/lib/staff";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await businessAuth(req, "staff.manage");
  if (!auth.ok) return auth.response;
  await revokeInvitation(auth.session, (await params).id);
  return json({ ok: true });
}
