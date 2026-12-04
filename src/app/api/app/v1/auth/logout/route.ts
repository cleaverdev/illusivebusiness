import { revokeAppSession, userFromBearer } from "@/lib/auth";
import { json } from "@/lib/app-api/http";

/** Déconnexion : le jeton de cet appareil est révoqué côté serveur. */
export async function POST(req: Request) {
  const user = await userFromBearer(req);
  if (user) await revokeAppSession(user.token);
  return json({ ok: true });
}
