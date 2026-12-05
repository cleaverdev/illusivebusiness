"use server";

import { after } from "next/server";
import { pushEstablishmentUpdate } from "@/lib/wallet/apns";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/ui/Form";
import { BillingError, createCheckout, createPortal } from "@/lib/billing";
import { addEstablishment, EstablishmentError, regenerateJoinCode, updateEstablishment } from "@/lib/establishments";
import { clientIp } from "@/lib/request";
import { getBusinessSession, PermissionError, requirePermission, setActiveEstablishment } from "@/lib/session";

const str = (fd: FormData, key: string, max = 120) => String(fd.get(key) ?? "").trim().slice(0, max);

function fail(error: unknown): FormState {
  if (error instanceof PermissionError || error instanceof BillingError || error instanceof EstablishmentError) return { error: error.message };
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
    await updateEstablishment(
      session,
      { name: fd.get("name"), address: fd.get("address"), city: fd.get("city"), phone: fd.get("phone") },
      await clientIp(),
    );
    const id = session.establishment.id;
    after(() => pushEstablishmentUpdate(id));
    revalidatePath("/business", "layout");
    return { success: "Établissement enregistré." };
  } catch (e) {
    return fail(e);
  }
}

export async function addEstablishmentAction(_: FormState, fd: FormData): Promise<FormState> {
  try {
    const session = await requirePermission("settings.manage", { operate: true });
    const id = await addEstablishment(session, { name: fd.get("name"), city: fd.get("city") });
    await setActiveEstablishment(id);
  } catch (e) {
    return fail(e);
  }
  redirect("/business");
}

export async function regenerateJoinCodeAction(): Promise<FormState> {
  try {
    const session = await requirePermission("settings.manage");
    await regenerateJoinCode(session);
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
