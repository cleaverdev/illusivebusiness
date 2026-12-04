import { authenticate, createAppSession } from "@/lib/auth";
import { body, fail, json, publicUser, str } from "@/lib/app-api/http";
import { db } from "@/lib/db";

/** Connexion depuis l'app iPhone : renvoie un jeton à conserver dans le trousseau. */
export async function POST(req: Request) {
  const b = await body(req);
  const result = await authenticate(str(b.email), str(b.password, 500));
  if (!result.ok) return fail(result.error, 401);
  const token = await createAppSession(result.userId);
  const { rows } = await db.query("select id, email, first_name, last_name from users where id = $1", [result.userId]);
  const u = rows[0];
  return json({ token, user: publicUser({ id: u.id, email: u.email, firstName: u.first_name, lastName: u.last_name, isAdmin: false }) });
}
