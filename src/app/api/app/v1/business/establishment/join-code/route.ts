import { businessAuth } from "@/lib/app-api/business";
import { json } from "@/lib/app-api/http";
import { regenerateJoinCode } from "@/lib/establishments";
import { appUrl } from "@/lib/request";

/** Nouveau lien d'inscription : l'ancien lien et l'ancienne affiche ne fonctionnent plus. */
export async function POST(req: Request) {
  const auth = await businessAuth(req, "settings.manage");
  if (!auth.ok) return auth.response;
  const code = await regenerateJoinCode(auth.session);
  return json({ joinCode: code, joinUrl: `${await appUrl()}/rejoindre/${code}` });
}
