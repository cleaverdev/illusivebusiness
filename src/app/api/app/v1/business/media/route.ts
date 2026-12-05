import { businessAuth, businessError } from "@/lib/app-api/business";
import { fail, json } from "@/lib/app-api/http";
import { storeMedia, type MediaKind } from "@/lib/media";
import { appUrl } from "@/lib/request";

/** Logo ou bannière d'une carte, envoyé depuis la photothèque (multipart : « file », « kind »). */
export async function POST(req: Request) {
  const auth = await businessAuth(req, "cards.manage");
  if (!auth.ok) return auth.response;
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return fail("Envoi illisible.");
  }
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choisissez une image.");
  const kind: MediaKind = fd.get("kind") === "strip" ? "strip" : "logo";
  try {
    const id = await storeMedia(auth.session.establishment.id, kind, file);
    return json({ id, url: `${await appUrl()}/api/media/${id}` }, 201);
  } catch (e) {
    return businessError(e);
  }
}
