/** Types et règles des cartes partagés entre le serveur et l'éditeur (aucune donnée secrète). */

export type ProgramKind = "stamps" | "points";
export type ProgramStatus = "draft" | "published" | "archived";
export type StampShape = "round" | "square";

export interface CardDesign {
  background: string;
  foreground: string;
  label: string;
  stampShape: StampShape;
  logoText: string;
  logoMediaId: string | null;
  stripMediaId: string | null;
}

export interface CardContent {
  name: string;
  description: string;
  rewardLabel: string;
  stampsRequired: number | null;
  pointsRequired: number | null;
  pointsPerEuro: number | null;
  terms: string;
  design: CardDesign;
}

export const DEFAULT_DESIGN: CardDesign = {
  background: "#CE2C37",
  foreground: "#F5EFDC",
  label: "#F3D9D2",
  stampShape: "round",
  logoText: "",
  logoMediaId: null,
  stripMediaId: null,
};

export const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

export function normalizeDesign(input: Partial<CardDesign> | null | undefined): CardDesign {
  const d = { ...DEFAULT_DESIGN, ...(input ?? {}) };
  return {
    background: HEX_RE.test(d.background) ? d.background.toUpperCase() : DEFAULT_DESIGN.background,
    foreground: HEX_RE.test(d.foreground) ? d.foreground.toUpperCase() : DEFAULT_DESIGN.foreground,
    label: HEX_RE.test(d.label) ? d.label.toUpperCase() : DEFAULT_DESIGN.label,
    stampShape: d.stampShape === "square" ? "square" : "round",
    logoText: String(d.logoText ?? "").slice(0, 30),
    logoMediaId: d.logoMediaId || null,
    stripMediaId: d.stripMediaId || null,
  };
}

/** Contraste WCAG entre deux couleurs hexadécimales. */
export function contrastRatio(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Erreurs bloquantes pour la publication. */
export function validateContent(kind: ProgramKind, c: CardContent): string[] {
  const errors: string[] = [];
  if (!c.name.trim()) errors.push("Donnez un nom à la carte.");
  if (c.name.length > 40) errors.push("Le nom de la carte ne doit pas dépasser 40 caractères.");
  if (!c.rewardLabel.trim()) errors.push("Indiquez la récompense.");
  if (kind === "stamps" && !(c.stampsRequired && c.stampsRequired >= 1 && c.stampsRequired <= 50))
    errors.push("Le nombre de tampons doit être compris entre 1 et 50.");
  if (kind === "points") {
    if (!(c.pointsRequired && c.pointsRequired > 0)) errors.push("Indiquez le nombre de points de la récompense.");
    if (!(c.pointsPerEuro && c.pointsPerEuro > 0)) errors.push("Indiquez combien de points rapporte un euro.");
  }
  if (contrastRatio(c.design.background, c.design.foreground) < 3)
    errors.push("Le texte de la carte n'est pas assez lisible sur la couleur de fond.");
  return errors;
}

export function balanceOf(kind: ProgramKind, m: { stamps: number; points: number }) {
  return kind === "stamps" ? m.stamps : m.points;
}

export function requiredOf(kind: ProgramKind, c: { stampsRequired: number | null; pointsRequired: number | null }) {
  return (kind === "stamps" ? c.stampsRequired : c.pointsRequired) ?? 0;
}

export function progressLabel(kind: ProgramKind, balance: number, required: number) {
  return kind === "stamps" ? `${balance} / ${required} tampons` : `${balance} / ${required} points`;
}
