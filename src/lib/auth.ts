import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { audit } from "./audit";
import { hashPassword, randomToken, sha256, verifyPassword } from "./crypto";
import { db } from "./db";
import { clientIp, userAgent } from "./request";

const COOKIE = "illusive_session";
const SESSION_DAYS = 30;

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isAdmin: boolean;
}

export async function createSession(userId: string) {
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.query(
    "insert into sessions (id, user_id, expires_at, user_agent, ip) values ($1, $2, $3, $4, $5)",
    [sha256(token), userId, expires, await userAgent(), await clientIp()],
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

/** Session de l'app iPhone : le jeton est renvoyé à l'app (en-tête Authorization), pas dans un cookie. */
export async function createAppSession(userId: string) {
  const token = randomToken(32);
  await db.query(
    "insert into sessions (id, user_id, expires_at, user_agent, ip) values ($1, $2, now() + interval '180 days', $3, $4)",
    [sha256(token), userId, await userAgent(), await clientIp()],
  );
  return token;
}

/** Utilisateur d'un jeton d'app (« Authorization: Bearer … »), ou null. */
export async function userFromBearer(req: Request): Promise<(User & { token: string }) | null> {
  const match = /^Bearer ([A-Za-z0-9_-]{20,100})$/.exec(req.headers.get("authorization") ?? "");
  if (!match) return null;
  const { rows } = await db.query(
    `select u.id, u.email, u.first_name, u.last_name, u.is_admin
       from sessions s join users u on u.id = s.user_id
      where s.id = $1 and s.expires_at > now()`,
    [sha256(match[1])],
  );
  const row = rows[0];
  if (!row) return null;
  return { id: row.id, email: row.email, firstName: row.first_name, lastName: row.last_name, isAdmin: row.is_admin, token: match[1] };
}

export async function revokeAppSession(token: string) {
  await db.query("delete from sessions where id = $1", [sha256(token)]);
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.query("delete from sessions where id = $1", [sha256(token)]);
  jar.delete(COOKIE);
}

/** Utilisateur connecté, ou null. Lu une fois par requête. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const { rows } = await db.query(
    `select u.id, u.email, u.first_name, u.last_name, u.is_admin
       from sessions s join users u on u.id = s.user_id
      where s.id = $1 and s.expires_at > now()`,
    [sha256(token)],
  );
  const row = rows[0];
  if (!row) return null;
  return { id: row.id, email: row.email, firstName: row.first_name, lastName: row.last_name, isAdmin: row.is_admin };
});

export async function requireUser(loginPath: string, next?: string): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(next ? `${loginPath}?suite=${encodeURIComponent(next)}` : loginPath);
  return user;
}

// ——— Inscription / connexion ———

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 10;

export type AuthResult = { ok: true; userId: string } | { ok: false; error: string };

export async function registerUser(input: {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}): Promise<AuthResult> {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: "Adresse e-mail invalide." };
  if (input.password.length < MIN_PASSWORD)
    return { ok: false, error: `Le mot de passe doit contenir au moins ${MIN_PASSWORD} caractères.` };
  if (!input.firstName.trim() || !input.lastName.trim()) return { ok: false, error: "Indiquez votre prénom et votre nom." };

  const hash = await hashPassword(input.password);
  const { rows } = await db.query(
    `insert into users (email, password_hash, first_name, last_name) values ($1, $2, $3, $4)
     on conflict (email) do nothing returning id`,
    [email, hash, input.firstName.trim(), input.lastName.trim()],
  );
  if (!rows[0]) return { ok: false, error: "Un compte existe déjà avec cette adresse. Connectez-vous." };
  await audit({ userId: rows[0].id, action: "user.register", ip: await clientIp() });
  return { ok: true, userId: rows[0].id };
}

const MAX_FAILED = 8;
const LOCK_MINUTES = 15;

/** Vérifie e-mail et mot de passe, avec blocage après trop d'échecs. */
export async function authenticate(emailInput: string, password: string): Promise<AuthResult> {
  const email = emailInput.trim().toLowerCase();
  const ip = await clientIp();
  const { rows: recent } = await db.query(
    `select count(*)::int as n from login_attempts
      where email = $1 and not success and created_at > now() - make_interval(mins => $2)`,
    [email, LOCK_MINUTES],
  );
  if (recent[0].n >= MAX_FAILED) {
    return { ok: false, error: `Trop de tentatives. Réessayez dans ${LOCK_MINUTES} minutes.` };
  }

  const { rows } = await db.query("select id, password_hash from users where email = $1", [email]);
  const ok = rows[0] ? await verifyPassword(password, rows[0].password_hash) : false;
  await db.query("insert into login_attempts (email, ip, success) values ($1, $2, $3)", [email, ip, ok]);
  if (!ok) return { ok: false, error: "E-mail ou mot de passe incorrect." };
  await audit({ userId: rows[0].id, action: "user.login", ip });
  return { ok: true, userId: rows[0].id };
}

/** N'accepte que les chemins internes comme destination après connexion. */
export function safeNext(value: FormDataEntryValue | string | null | undefined, fallback: string) {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : fallback;
}
