import { after } from "next/server";
import { businessAuth, businessError } from "@/lib/app-api/business";
import { cardDetailJson, contentFromJson } from "@/lib/app-api/cards";
import { body, fail, json } from "@/lib/app-api/http";
import { getProgram, publishProgram, saveDraft } from "@/lib/programs";
import { appUrl } from "@/lib/request";
import { pushProgramUpdate } from "@/lib/wallet/apns";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const auth = await businessAuth(req, "cards.manage");
  if (!auth.ok) return auth.response;
  const program = await getProgram(auth.session.establishment.id, (await params).id);
  if (!program) return fail("Carte introuvable.", 404);
  return json({ card: cardDetailJson(program, await appUrl()) });
}

/** Enregistre le brouillon ; avec « publish », le publie aussitôt (soldes et historique des clients conservés). */
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  const b = await body(req);
  const publish = b.publish === true;
  const auth = await businessAuth(req, "cards.manage", publish ? { operate: true } : {});
  if (!auth.ok) return auth.response;
  try {
    await saveDraft(auth.session, id, contentFromJson(b.content));
    if (publish) {
      await publishProgram(auth.session, id);
      after(() => pushProgramUpdate(id));
    }
  } catch (e) {
    return businessError(e);
  }
  const program = await getProgram(auth.session.establishment.id, id);
  return json({
    card: program ? cardDetailJson(program, await appUrl()) : null,
    message: publish ? "Carte publiée. Les cartes des clients se mettent à jour." : "Brouillon enregistré.",
  });
}
