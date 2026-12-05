import { after } from "next/server";
import { businessAuth, businessError } from "@/lib/app-api/business";
import { cardDetailJson } from "@/lib/app-api/cards";
import { body, json } from "@/lib/app-api/http";
import { getProgram, setArchived } from "@/lib/programs";
import { appUrl } from "@/lib/request";
import { pushProgramUpdate } from "@/lib/wallet/apns";

/** Archiver (plus d'inscription ni de scan, historique conservé) ou restaurer une carte. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const archived = (await body(req)).archived === true;
  const auth = await businessAuth(req, "cards.manage", archived ? {} : { operate: true });
  if (!auth.ok) return auth.response;
  try {
    await setArchived(auth.session, id, archived);
    after(() => pushProgramUpdate(id));
  } catch (e) {
    return businessError(e);
  }
  const program = await getProgram(auth.session.establishment.id, id);
  return json({ card: program ? cardDetailJson(program, await appUrl()) : null });
}
