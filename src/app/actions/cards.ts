"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import type { FormState } from "@/components/ui/Form";
import { normalizeDesign, type CardContent, type ProgramKind } from "@/lib/cards";
import { MediaError, storeMedia, type MediaKind } from "@/lib/media";
import {
  CardError,
  createProgram,
  discardDraft,
  duplicateProgram,
  publishProgram,
  saveDraft,
  setArchived,
} from "@/lib/programs";
import { PermissionError, requirePermission } from "@/lib/session";
import { pushProgramUpdate } from "@/lib/wallet/apns";

function fail(error: unknown): FormState {
  if (error instanceof PermissionError || error instanceof CardError || error instanceof MediaError) return { error: error.message };
  throw error;
}

const num = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : null;
};

export async function createCardAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const session = await requirePermission("cards.manage", { operate: true });
    const kind: ProgramKind = fd.get("kind") === "points" ? "points" : "stamps";
    id = await createProgram(session, kind, String(fd.get("name") ?? ""));
  } catch (e) {
    return fail(e);
  }
  redirect(`/business/cartes/${id}`);
}

function contentFrom(fd: FormData): CardContent {
  return {
    name: String(fd.get("name") ?? ""),
    description: String(fd.get("description") ?? ""),
    rewardLabel: String(fd.get("rewardLabel") ?? ""),
    stampsRequired: num(fd.get("stampsRequired")),
    pointsRequired: num(fd.get("pointsRequired")),
    pointsPerEuro: num(fd.get("pointsPerEuro")),
    terms: String(fd.get("terms") ?? ""),
    design: normalizeDesign({
      background: String(fd.get("background") ?? ""),
      foreground: String(fd.get("foreground") ?? ""),
      label: String(fd.get("label") ?? ""),
      stampShape: fd.get("stampShape") === "square" ? "square" : "round",
      logoText: String(fd.get("logoText") ?? ""),
      logoMediaId: String(fd.get("logoMediaId") ?? "") || null,
      stripMediaId: String(fd.get("stripMediaId") ?? "") || null,
    }),
  };
}

/** Enregistrer le brouillon, et publier si demandé (bouton « intent »). */
export async function saveCardAction(_: FormState, fd: FormData): Promise<FormState> {
  const programId = String(fd.get("programId") ?? "");
  const publish = fd.get("intent") === "publish";
  try {
    const session = await requirePermission("cards.manage", publish ? { operate: true } : {});
    await saveDraft(session, programId, contentFrom(fd));
    if (publish) {
      await publishProgram(session, programId);
      after(() => pushProgramUpdate(programId));
    }
  } catch (e) {
    revalidatePath(`/business/cartes/${programId}`);
    return fail(e);
  }
  revalidatePath(`/business/cartes/${programId}`);
  revalidatePath("/business/cartes");
  return { success: publish ? "Carte publiée. Les cartes des clients se mettent à jour, soldes et historique conservés." : "Brouillon enregistré." };
}

export async function discardDraftAction(_: FormState, fd: FormData): Promise<FormState> {
  const programId = String(fd.get("programId") ?? "");
  try {
    const session = await requirePermission("cards.manage");
    await discardDraft(session, programId);
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/business/cartes/${programId}`);
  return { success: "Modifications abandonnées : la version publiée reste en place." };
}

export async function duplicateCardAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const session = await requirePermission("cards.manage", { operate: true });
    id = await duplicateProgram(session, String(fd.get("programId") ?? ""));
  } catch (e) {
    return fail(e);
  }
  redirect(`/business/cartes/${id}`);
}

export async function archiveCardAction(_: FormState, fd: FormData): Promise<FormState> {
  const programId = String(fd.get("programId") ?? "");
  const archived = fd.get("archived") === "1";
  try {
    const session = await requirePermission("cards.manage", archived ? {} : { operate: true });
    await setArchived(session, programId, archived);
    after(() => pushProgramUpdate(programId));
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/business/cartes");
  revalidatePath(`/business/cartes/${programId}`);
  return {
    success: archived
      ? "Carte archivée. Les clients la voient comme terminée, leur historique est conservé."
      : "Carte restaurée.",
  };
}

/** Envoi d'un logo ou d'une bannière : renvoie l'identifiant de l'image convertie. */
export async function uploadMediaAction(fd: FormData): Promise<{ id?: string; error?: string }> {
  try {
    const session = await requirePermission("cards.manage");
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) return { error: "Choisissez une image." };
    const kind: MediaKind = fd.get("kind") === "strip" ? "strip" : "logo";
    return { id: await storeMedia(session.establishment.id, kind, file) };
  } catch (e) {
    const r = fail(e);
    return { error: r?.error };
  }
}
