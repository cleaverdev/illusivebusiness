import { businessAuth, businessError } from "@/lib/app-api/business";
import { json } from "@/lib/app-api/http";
import { duplicateProgram } from "@/lib/programs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await businessAuth(req, "cards.manage", { operate: true });
  if (!auth.ok) return auth.response;
  try {
    return json({ id: await duplicateProgram(auth.session, (await params).id) }, 201);
  } catch (e) {
    return businessError(e);
  }
}
