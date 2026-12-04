"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/ui/Form";
import { audit } from "@/lib/audit";
import { BillingError, createCheckout, createPortal } from "@/lib/billing";
import { shortCode } from "@/lib/crypto";
import { db, transaction } from "@/lib/db";
import { clientIp } from "@/lib/request";
import { getBusinessSession, PermissionError, requirePermission, setActiveEstablishment } from "@/lib/session";

const str = (fd: FormData, key: string, max = 120) => String(fd.get(key) ?? "").trim().slice(0, max);

function fail(error: unknown): FormState {
  if (error instanceof PermissionError || error instanceof BillingError) return { error: error.message };
  throw error;
}

export async function switchEstablishmentAction(fd: FormData) {
  const session = await getBusinessSession();
  const id = str(fd, "establishmentId", 40);
  if (session.establishments.some((e) => e.id === id)) await setActiveEstablishment(id);
  redirect("/business");
}

export async function updateEstablishmentAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const session = await requirePermission("settings.manage");
    const name = str(fd, "name", 80);
    if (name.length < 2) return { error: "Indiquez le nom de l'établissement." };
    await db.query(
      "update establishments set name = $2, address = $3, city = $4, phone = $5 where id = $1",
      [session.establishment.id, name, str(fd, "address", 160) || null, str(fd, "city", 80) || null, str(fd, "phone", 30) || null],
    );
    await db.query("update memberships m set updated_at = now() from programs p where p.id = m.program_id and p.establishment_id = $1", [session.establishment.id]);
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "establishment.update", ip: await clientIp() });
    revalidatePath("/business", "layout");
    return { success: "Établissement enregistré." };
  } catch (e) {
    return fail(e);
  }
}

export async function addEstablishmentAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const session = await requirePermission("settings.manage", { operate: true });
    if (session.role !== "owner") return { error: "Seul le propriétaire peut ajouter un établissement." };
    const name = str(fd, "name", 80);
    if (name.length < 2) return { error: "Indiquez le nom du nouvel établissement." };
    const limit = session.billing.limits.establishments;
    const id = await transaction(async (client) => {
      const { rows } = await client.query("select count(*)::int as n from establishments where merchant_id = $1", [session.merchantId]);
      if (limit !== null && rows[0].n >= limit) {
        throw new PermissionError(`Votre formule ${session.billing.planName} permet ${limit} établissement(s).`);
      }
      const { rows: etab } = await client.query(
        "insert into establishments (merchant_id, name, city, join_code) values ($1, $2, $3, $4) returning id",
        [session.merchantId, name, str(fd, "city", 80) || null, shortCode(8)],
      );
      await client.query("insert into staff_members (establishment_id, user_id, role) values ($1, $2, 'owner')", [etab[0].id, session.user.id]);
      await audit({ userId: session.user.id, establishmentId: etab[0].id, action: "establishment.create" }, client);
      return etab[0].id as string;
    });
    await setActiveEstablishment(id);
  } catch (e) {
    return fail(e);
  }
  redirect("/business");
}

export async function regenerateJoinCodeAction(): Promise<FormState> {
  try {
    const session = await requirePermission("settings.manage");
    await db.query("update establishments set join_code = $2 where id = $1", [session.establishment.id, shortCode(8)]);
    await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "establishment.join_code_reset" });
    revalidatePath("/business/reglages");
    return { success: "Nouveau lien créé. L'ancien lien et l'ancienne affiche ne fonctionnent plus." };
  } catch (e) {
    return fail(e);
  }
}

export async function checkoutAction(_: FormState, fd: FormData): Promise<FormState> {
  let url: string;
  try {
    const session = await requirePermission("settings.manage");
    if (session.role !== "owner") return { error: "Seul le propriétaire gère l'abonnement." };
    url = await createCheckout(session, str(fd, "plan", 40));
  } catch (e) {
    return fail(e);
  }
  redirect(url);
}

export async function portalAction(): Promise<FormState> {
  let url: string;
  try {
    const session = await requirePermission("settings.manage");
    if (session.role !== "owner") return { error: "Seul le propriétaire gère l'abonnement." };
    url = await createPortal(session);
  } catch (e) {
    return fail(e);
  }
  redirect(url);
}
