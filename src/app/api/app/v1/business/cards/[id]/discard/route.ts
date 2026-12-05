import { businessAuth, businessError } from "@/lib/app-api/business";
import { cardDetailJson } from "@/lib/app-api/cards";
import { json } from "@/lib/app-api/http";
import { discardDraft, getProgram } from "@/lib/programs";
import { appUrl } from "@/lib/request";

/** Abandonne le brouillon : la version publiée reste en place. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await businessAuth(req, "cards.manage");
  if (!auth.ok) return auth.response;
  const { id } = await params;
  try {
    await discardDraft(auth.session, id);
  } catch (e) {
    return businessError(e);
  }
  const program = await getProgram(auth.session.establishment.id, id);
  return json({ card: program ? cardDetailJson(program, await appUrl()) : null });
}
