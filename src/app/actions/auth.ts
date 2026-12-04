"use server";

import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { authenticate, createSession, destroySession, getCurrentUser, registerUser, safeNext } from "@/lib/auth";
import type { FormState } from "@/components/ui/Form";
import { sha256, shortCode } from "@/lib/crypto";
import { db, transaction } from "@/lib/db";
import { trialSettings } from "@/lib/platform";
import { clientIp } from "@/lib/request";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

// ——— Connexion (commune aux espaces) ———

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const result = await authenticate(str(fd, "email"), String(fd.get("password") ?? ""));
  if (!result.ok) return { error: result.error };
  await createSession(result.userId);
  redirect(safeNext(fd.get("suite"), str(fd, "space") === "client" ? "/client" : "/business"));
}

export async function logoutAction(fd: FormData) {
  await destroySession();
  redirect(str(fd, "space") === "client" ? "/client/connexion" : "/business/connexion");
}

// ——— Illusive Business ———

async function createMerchant(userId: string, input: { business: string; city: string }) {
  const trial = await trialSettings();
  return transaction(async (client) => {
    const { rows: merchant } = await client.query(
      `insert into merchants (name, plan_code, subscription_status, trial_ends_at)
       values ($1, $2, 'trialing', now() + make_interval(days => $3)) returning id`,
      [input.business, trial.plan, trial.days],
    );
    const { rows: etab } = await client.query(
      "insert into establishments (merchant_id, name, city, join_code) values ($1, $2, $3, $4) returning id",
      [merchant[0].id, input.business, input.city || null, shortCode(8)],
    );
    await client.query(
      "insert into staff_members (establishment_id, user_id, role) values ($1, $2, 'owner')",
      [etab[0].id, userId],
    );
    await audit(
      { userId, establishmentId: etab[0].id, action: "merchant.create", details: { trialDays: trial.days, plan: trial.plan }, ip: await clientIp() },
      client,
    );
  });
}

export async function businessSignupAction(_: FormState, fd: FormData): Promise<FormState> {
  const business = str(fd, "business");
  if (business.length < 2) return { error: "Indiquez le nom de votre commerce." };
  if (fd.get("terms") !== "on") return { error: "Acceptez les conditions d'utilisation pour continuer." };

  const result = await registerUser({
    email: str(fd, "email"),
    password: String(fd.get("password") ?? ""),
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
  });
  if (!result.ok) return { error: result.error };
  await createMerchant(result.userId, { business: business.slice(0, 80), city: str(fd, "city").slice(0, 80) });
  await createSession(result.userId);
  redirect("/business/cartes/nouvelle?bienvenue=1");
}

/** Compte existant (client, employé…) qui ouvre son propre commerce. */
export async function createEstablishmentAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/business/connexion");
  const business = str(fd, "business");
  if (business.length < 2) return { error: "Indiquez le nom de votre commerce." };
  if (fd.get("terms") !== "on") return { error: "Acceptez les conditions d'utilisation pour continuer." };
  await createMerchant(user.id, { business: business.slice(0, 80), city: str(fd, "city").slice(0, 80) });
  redirect("/business/cartes/nouvelle?bienvenue=1");
}

/** Accepte une invitation d'équipe : crée le compte si besoin, puis rattache à l'établissement. */
export async function acceptInvitationAction(_: FormState, fd: FormData): Promise<FormState> {
  const token = str(fd, "token");
  const { rows } = await db.query(
    `select id, establishment_id, email, role, permissions from staff_invitations
      where token_hash = $1 and accepted_at is null and revoked_at is null and expires_at > now()`,
    [sha256(token)],
  );
  const invite = rows[0];
  if (!invite) return { error: "Cette invitation n'est plus valable. Demandez-en une nouvelle." };

  let user = await getCurrentUser();
  if (!user) {
    const result = await registerUser({
      email: invite.email,
      password: String(fd.get("password") ?? ""),
      firstName: str(fd, "firstName"),
      lastName: str(fd, "lastName"),
    });
    if (!result.ok) return { error: result.error };
    await createSession(result.userId);
    user = { id: result.userId } as NonNullable<typeof user>;
  } else if (user.email.toLowerCase() !== String(invite.email).toLowerCase()) {
    return { error: `Cette invitation est destinée à ${invite.email}. Déconnectez-vous pour l'accepter.` };
  }

  await transaction(async (client) => {
    await client.query(
      `insert into staff_members (establishment_id, user_id, role, permissions) values ($1, $2, $3, $4)
       on conflict (establishment_id, user_id) do update set role = excluded.role, permissions = excluded.permissions, active = true`,
      [invite.establishment_id, user!.id, invite.role, invite.permissions],
    );
    await client.query("update staff_invitations set accepted_at = now() where id = $1", [invite.id]);
    await audit({ userId: user!.id, establishmentId: invite.establishment_id, action: "staff.join", details: { role: invite.role } }, client);
  });
  redirect("/business");
}

// ——— Illusive Client ———

export async function clientSignupAction(_: FormState, fd: FormData): Promise<FormState> {
  if (fd.get("terms") !== "on") return { error: "Acceptez les conditions d'utilisation pour continuer." };
  const result = await registerUser({
    email: str(fd, "email"),
    password: String(fd.get("password") ?? ""),
    firstName: str(fd, "firstName"),
    lastName: str(fd, "lastName"),
  });
  if (!result.ok) return { error: result.error };
  await db.query("insert into customers (user_id) values ($1) on conflict do nothing", [result.userId]);
  await createSession(result.userId);
  redirect(safeNext(fd.get("suite"), "/client"));
}
