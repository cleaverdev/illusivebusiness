import "server-only";
import { userFromBearer, type User } from "../auth";
import { EstablishmentError } from "../establishments";
import { MediaError } from "../media";
import { CardError } from "../programs";
import { StaffError } from "../staff";
import { PermissionError, checkPermission, loadBusinessSession, type BusinessSession, type Permission } from "../session";
import { fail, unauthorized } from "./http";

/**
 * Espace commerçant de l'app iPhone (/api/app/v1/business). Même session et mêmes règles que le site :
 * l'établissement choisi arrive dans l'en-tête « X-Establishment », chaque droit est vérifié ici.
 */
export type BusinessAuth =
  | { ok: true; user: User & { token: string }; session: BusinessSession }
  | { ok: false; response: Response };

export async function businessAuth(
  req: Request,
  permission?: Permission,
  opts: { operate?: boolean } = {},
): Promise<BusinessAuth> {
  const user = await userFromBearer(req);
  if (!user) return { ok: false, response: unauthorized() };
  const session = await loadBusinessSession(user, req.headers.get("x-establishment"));
  if (!session) return { ok: false, response: fail("Ce compte n'a pas encore de commerce.", 403) };
  if (permission) {
    try {
      checkPermission(session, permission, opts);
    } catch (e) {
      if (e instanceof PermissionError) return { ok: false, response: fail(e.message, 403) };
      throw e;
    }
  }
  return { ok: true, user, session };
}

/** Ce que l'app affiche du commerce : jamais d'identifiant Stripe ni de donnée de facturation. */
export function publicBusiness(session: BusinessSession, base: string, publishedPrograms: number) {
  return {
    user: { id: session.user.id, email: session.user.email, firstName: session.firstName, lastName: session.lastName },
    role: session.role,
    permissions: [...session.permissions],
    canOperate: session.billing.canOperate,
    establishment: {
      ...session.establishment,
      joinUrl: `${base}/rejoindre/${session.establishment.joinCode}`,
    },
    establishments: session.establishments,
    publishedPrograms,
  };
}

/** Erreurs métier attendues (règle non respectée, limite de formule…) : message affiché tel quel dans l'app. */
export function businessError(e: unknown): Response {
  if (e instanceof PermissionError) return fail(e.message, 403);
  if (e instanceof CardError || e instanceof MediaError || e instanceof StaffError || e instanceof EstablishmentError) {
    return fail(e.message, 422);
  }
  throw e;
}
