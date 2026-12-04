"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/ui/Form";
import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPlan, setSetting } from "@/lib/platform";
import { clientIp } from "@/lib/request";

async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/connexion");
  if (!user.isAdmin) throw new Error("Accès réservé à l'administration Illusive.");
  return user;
}

const intOrNull = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Math.trunc(Number(s));
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export async function savePlanAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const code = String(fd.get("code") ?? "").trim().toLowerCase();
  if (!/^[a-z0-9-]{2,30}$/.test(code)) return { error: "Code invalide (lettres minuscules, chiffres, tirets)." };
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return { error: "Nom requis." };
  const price = Math.round(Number(String(fd.get("price") ?? "0").replace(",", ".")) * 100);
  if (!Number.isFinite(price) || price < 0) return { error: "Prix invalide." };
  const stripePrice = String(fd.get("stripePriceId") ?? "").trim();
  if (stripePrice && !/^price_[A-Za-z0-9]+$/.test(stripePrice)) return { error: "Identifiant de prix Stripe invalide (price_…)." };

  await db.query(
    `insert into plans (code, name, description, monthly_price_cents, stripe_price_id, max_establishments, max_programs, max_staff,
                        max_customers, apple_wallet, is_public, sort_order, updated_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())
     on conflict (code) do update set name = excluded.name, description = excluded.description,
        monthly_price_cents = excluded.monthly_price_cents, stripe_price_id = excluded.stripe_price_id,
        max_establishments = excluded.max_establishments, max_programs = excluded.max_programs, max_staff = excluded.max_staff,
        max_customers = excluded.max_customers, apple_wallet = excluded.apple_wallet, is_public = excluded.is_public,
        sort_order = excluded.sort_order, updated_at = now()`,
    [
      code,
      name.slice(0, 40),
      String(fd.get("description") ?? "").trim().slice(0, 200),
      price,
      stripePrice || null,
      intOrNull(fd.get("maxEstablishments")),
      intOrNull(fd.get("maxPrograms")),
      intOrNull(fd.get("maxStaff")),
      intOrNull(fd.get("maxCustomers")),
      fd.get("appleWallet") === "on",
      fd.get("isPublic") === "on",
      intOrNull(fd.get("sortOrder")) ?? 0,
    ],
  );
  await audit({ userId: admin.id, action: "admin.plan_save", details: { code }, ip: await clientIp() });
  revalidatePath("/admin");
  return { success: `Formule ${name} enregistrée.` };
}

export async function saveTrialAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const days = intOrNull(fd.get("days"));
  if (days === null || days > 365) return { error: "Durée d'essai entre 0 et 365 jours." };
  const plan = String(fd.get("plan") ?? "");
  if (!(await getPlan(plan))) return { error: "Formule d'essai introuvable." };
  await setSetting("trial_days", days);
  await setSetting("trial_plan", plan);
  await audit({ userId: admin.id, action: "admin.trial_save", details: { days, plan } });
  revalidatePath("/admin");
  return { success: "Essai gratuit enregistré. Il s'applique aux nouveaux commerçants." };
}

export async function saveLegalAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  await setSetting("legal_terms", String(fd.get("terms") ?? "").slice(0, 100_000));
  await setSetting("legal_privacy", String(fd.get("privacy") ?? "").slice(0, 100_000));
  await audit({ userId: admin.id, action: "admin.legal_save" });
  revalidatePath("/conditions");
  revalidatePath("/confidentialite");
  return { success: "Documents publiés." };
}

/** Ajustement manuel d'un commerçant (contrat Enterprise, geste commercial, prolongation d'essai). */
export async function updateMerchantAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("merchantId") ?? "");
  const plan = String(fd.get("plan") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!(await getPlan(plan))) return { error: "Formule introuvable." };
  if (!["trialing", "active", "past_due", "canceled", "incomplete", "unpaid"].includes(status)) return { error: "Statut invalide." };
  const trialEnd = String(fd.get("trialEndsAt") ?? "");
  await db.query(
    `update merchants set plan_code = $2, subscription_status = $3,
            trial_ends_at = case when $4 = '' then trial_ends_at else ($4::date + interval '1 day' - interval '1 second') end
      where id = $1`,
    [id, plan, status, /^\d{4}-\d{2}-\d{2}$/.test(trialEnd) ? trialEnd : ""],
  );
  await audit({ userId: admin.id, action: "admin.merchant_update", details: { merchantId: id, plan, status, trialEnd } });
  revalidatePath("/admin/commercants");
  return { success: "Commerçant mis à jour." };
}
