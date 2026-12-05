import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getCurrentUser, type User } from "./auth";
import { db } from "./db";

export type StaffRole = "owner" | "manager" | "employee";

export type Permission =
  | "scan"
  | "customers.read"
  | "cards.manage"
  | "operations.read"
  | "stats.read"
  | "staff.manage"
  | "settings.manage";

export const ALL_PERMISSIONS: Permission[] = [
  "scan",
  "customers.read",
  "cards.manage",
  "operations.read",
  "stats.read",
  "staff.manage",
  "settings.manage",
];

export const PERMISSION_LABEL: Record<Permission, string> = {
  scan: "Utiliser Scan Express",
  "customers.read": "Voir les clients",
  "cards.manage": "Créer et modifier les cartes",
  "operations.read": "Voir les opérations",
  "stats.read": "Voir les statistiques",
  "staff.manage": "Gérer l'équipe",
  "settings.manage": "Réglages de l'établissement",
};

/** Le responsable a tout sauf la facturation et l'équipe (réservées au propriétaire). */
const MANAGER_PERMISSIONS: Permission[] = ALL_PERMISSIONS.filter((p) => p !== "staff.manage" && p !== "settings.manage");

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "unpaid";

export interface Billing {
  planCode: string;
  planName: string;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  /** Faux quand l'essai est terminé ou l'abonnement arrêté : lecture seule. */
  canOperate: boolean;
  limits: { establishments: number | null; programs: number | null; staff: number | null; customers: number | null };
  appleWallet: boolean;
}

export interface BusinessSession {
  user: User;
  staffId: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  permissions: Set<Permission>;
  merchantId: string;
  establishment: {
    id: string;
    name: string;
    city: string | null;
    address: string | null;
    phone: string | null;
    joinCode: string;
    /** Rappel de proximité Apple Wallet : position confirmée par le commerçant et message (null = désactivé). */
    latitude: number | null;
    longitude: number | null;
    nearbyMessage: string | null;
  };
  establishments: { id: string; name: string }[];
  billing: Billing;
}

const ETAB_COOKIE = "illusive_etab";

export function billingFrom(row: Record<string, unknown>): Billing {
  const status = row.subscription_status as SubscriptionStatus;
  const trialEndsAt = row.trial_ends_at as Date | null;
  const canOperate =
    status === "active" || status === "past_due" || (status === "trialing" && !!trialEndsAt && trialEndsAt > new Date());
  return {
    planCode: row.plan_code as string,
    planName: row.plan_name as string,
    status,
    trialEndsAt: trialEndsAt?.toISOString() ?? null,
    currentPeriodEnd: (row.current_period_end as Date | null)?.toISOString() ?? null,
    canOperate,
    limits: {
      establishments: row.max_establishments as number | null,
      programs: row.max_programs as number | null,
      staff: row.max_staff as number | null,
      customers: row.max_customers as number | null,
    },
    appleWallet: row.apple_wallet as boolean,
  };
}

/**
 * Membre du personnel pour un utilisateur donné et l'établissement choisi (le premier par défaut).
 * Null si l'utilisateur n'a aucun établissement. Sert au site (cookie) et à l'app iPhone (jeton).
 */
export async function loadBusinessSession(user: User, chosen?: string | null): Promise<BusinessSession | null> {
  const { rows } = await db.query(
    `select s.id as staff_id, s.role, s.permissions,
            e.id as establishment_id, e.name as establishment_name, e.city, e.address, e.phone, e.join_code,
            e.latitude, e.longitude, e.nearby_message,
            m.id as merchant_id, m.plan_code, m.subscription_status, m.trial_ends_at, m.current_period_end,
            p.name as plan_name, p.max_establishments, p.max_programs, p.max_staff, p.max_customers, p.apple_wallet
       from staff_members s
       join establishments e on e.id = s.establishment_id
       join merchants m on m.id = e.merchant_id
       join plans p on p.code = m.plan_code
      where s.user_id = $1 and s.active
      order by e.created_at`,
    [user.id],
  );
  if (rows.length === 0) return null;

  const row = rows.find((r) => r.establishment_id === chosen) ?? rows[0];
  const role = row.role as StaffRole;

  return {
    user,
    staffId: row.staff_id,
    firstName: user.firstName,
    lastName: user.lastName,
    role,
    permissions: new Set(
      role === "owner" ? ALL_PERMISSIONS : role === "manager" ? MANAGER_PERMISSIONS : (row.permissions as Permission[]),
    ),
    merchantId: row.merchant_id,
    establishment: {
      id: row.establishment_id,
      name: row.establishment_name,
      city: row.city,
      address: row.address,
      phone: row.phone,
      joinCode: row.join_code,
      latitude: row.latitude as number | null,
      longitude: row.longitude as number | null,
      nearbyMessage: row.nearby_message as string | null,
    },
    establishments: rows.map((r) => ({ id: r.establishment_id, name: r.establishment_name })),
    billing: billingFrom(row),
  };
}

/**
 * Membre du personnel connecté, pour l'établissement choisi.
 * Sans session : page de connexion. Sans établissement : création de l'établissement.
 */
export const getBusinessSession = cache(async (): Promise<BusinessSession> => {
  const user = await getCurrentUser();
  if (!user) redirect("/business/connexion");
  const session = await loadBusinessSession(user, (await cookies()).get(ETAB_COOKIE)?.value);
  if (!session) redirect("/business/inscription/etablissement");
  return session;
});

export async function setActiveEstablishment(id: string) {
  (await cookies()).set(ETAB_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 31_536_000 });
}

export class PermissionError extends Error {}

/** À appeler dans chaque action serveur : la vérification ne repose jamais sur l'interface. */
export async function requirePermission(permission: Permission, opts: { operate?: boolean } = {}) {
  return checkPermission(await getBusinessSession(), permission, opts);
}

/** Vérifie une autorisation sur une session déjà chargée (site ou app iPhone). */
export function checkPermission(session: BusinessSession, permission: Permission, opts: { operate?: boolean } = {}) {
  if (!session.permissions.has(permission)) {
    throw new PermissionError("Vous n'avez pas l'autorisation d'effectuer cette action.");
  }
  if (opts.operate && !session.billing.canOperate) {
    throw new PermissionError("L'établissement est en lecture seule : cette action est suspendue.");
  }
  return session;
}

/** Version page : redirige vers le tableau de bord au lieu de lever une erreur. */
export async function requirePagePermission(permission: Permission) {
  const session = await getBusinessSession();
  if (!session.permissions.has(permission)) redirect("/business");
  return session;
}
