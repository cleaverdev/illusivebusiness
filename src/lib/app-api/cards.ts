import "server-only";
import { normalizeDesign, type CardContent } from "../cards";
import type { ProgramDetail, ProgramSummary, ProgramVersion } from "../programs";
import { publicDesign, str } from "./http";

/** Apparence éditable : adresses des images pour l'aperçu, identifiants pour les renvoyer à l'enregistrement. */
function editableDesign(design: CardContent["design"], base: string) {
  return { ...publicDesign(design, base), logoMediaId: design.logoMediaId, stripMediaId: design.stripMediaId };
}

function version(v: ProgramVersion | null, base: string) {
  if (!v) return null;
  return {
    version: v.version,
    name: v.name,
    description: v.description,
    rewardLabel: v.rewardLabel,
    stampsRequired: v.stampsRequired,
    pointsRequired: v.pointsRequired,
    pointsPerEuro: v.pointsPerEuro,
    terms: v.terms,
    design: editableDesign(v.design, base),
    publishedAt: v.publishedAt,
    updatedAt: v.updatedAt,
  };
}

export function cardSummaryJson(p: ProgramSummary, base: string) {
  return { ...p, design: publicDesign(p.design, base) };
}

export function cardDetailJson(p: ProgramDetail, base: string) {
  return {
    id: p.id,
    kind: p.kind,
    status: p.status,
    members: p.members,
    published: version(p.published, base),
    draft: version(p.draft, base),
    history: p.history,
  };
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const mediaId = (v: unknown) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : null);

/** Contenu envoyé par l'app, nettoyé comme celui du formulaire du site. */
export function contentFromJson(raw: unknown): CardContent {
  const c = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = (c.design && typeof c.design === "object" ? c.design : {}) as Record<string, unknown>;
  return {
    name: str(c.name, 40),
    description: str(c.description, 300),
    rewardLabel: str(c.rewardLabel, 60),
    stampsRequired: num(c.stampsRequired),
    pointsRequired: num(c.pointsRequired),
    pointsPerEuro: num(c.pointsPerEuro),
    terms: str(c.terms, 1000),
    design: normalizeDesign({
      background: str(d.background, 7),
      foreground: str(d.foreground, 7),
      label: str(d.label, 7),
      stampShape: d.stampShape === "square" ? "square" : "round",
      logoText: str(d.logoText, 30),
      logoMediaId: mediaId(d.logoMediaId),
      stripMediaId: mediaId(d.stripMediaId),
    }),
  };
}
