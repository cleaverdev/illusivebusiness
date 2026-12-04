import { createAppSession, registerUser } from "@/lib/auth";
import { body, fail, json, str } from "@/lib/app-api/http";

/** Création d'un compte client depuis l'app iPhone. */
export async function POST(req: Request) {
  const b = await body(req);
  const input = { email: str(b.email), password: str(b.password, 500), firstName: str(b.firstName, 60), lastName: str(b.lastName, 60) };
  const result = await registerUser(input);
  if (!result.ok) return fail(result.error, 400);
  const token = await createAppSession(result.userId);
  return json(
    {
      token,
      user: { id: result.userId, email: input.email.trim().toLowerCase(), firstName: input.firstName.trim(), lastName: input.lastName.trim() },
    },
    201,
  );
}
