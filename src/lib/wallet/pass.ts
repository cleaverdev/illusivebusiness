import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PKPass } from "passkit-generator";
import sharp, { type OverlayOptions } from "sharp";
import type { CardDesign } from "../cards";
import { getMedia } from "../media";
import type { MembershipCard } from "../membership";
import { passCode } from "../scan";
import { walletStatus } from "./config";

export class WalletUnavailableError extends Error {}

const rgb = (hex: string) =>
  `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;

let iconCache: Record<string, Buffer> | null = null;

/** Icône obligatoire du pass : l'emblème Illusive (fichier de marque fourni). */
async function icons() {
  if (iconCache) return iconCache;
  const svg = await readFile(path.join(process.cwd(), "public/brand/emblem-source.svg"));
  const render = (size: number) => sharp(svg, { density: 400 }).resize(size, size).png().toBuffer();
  const [one, two, three] = await Promise.all([render(29), render(58), render(87)]);
  iconCache = { "icon.png": one, "icon@2x.png": two, "icon@3x.png": three };
  return iconCache;
}

/** Bannière des tampons : une case par tampon, pleine quand obtenue. Rendue en PNG. */
export function stampStripSvg(design: CardDesign, balance: number, required: number, scale: number) {
  const W = 375 * scale;
  const H = 123 * scale;
  const count = Math.max(1, Math.min(required, 50));
  const cols = count <= 6 ? count : Math.min(10, Math.ceil(count / Math.ceil(count / 10)));
  const rows = Math.ceil(count / cols);
  const pad = 16 * scale;
  const cell = Math.min((W - pad * 2) / cols, (H - pad * 2) / rows);
  const r = cell * 0.36;
  const gridW = cell * cols;
  const gridH = cell * rows;
  const x0 = (W - gridW) / 2;
  const y0 = (H - gridH) / 2;
  const filled = Math.min(balance, count);
  const shapes: string[] = [];
  for (let i = 0; i < count; i++) {
    const cx = x0 + (i % cols) * cell + cell / 2;
    const cy = y0 + Math.floor(i / cols) * cell + cell / 2;
    const on = i < filled;
    const fill = on ? design.foreground : "none";
    const stroke = `stroke="${design.foreground}" stroke-width="${2 * scale}" stroke-opacity="${on ? 1 : 0.55}"`;
    shapes.push(
      design.stampShape === "square"
        ? `<rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" rx="${2 * scale}" fill="${fill}" ${stroke}/>`
        : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${stroke}/>`,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${shapes.join("")}</svg>`;
}

async function stripImages(card: MembershipCard) {
  const strip = card.design.stripMediaId ? await getMedia(card.design.stripMediaId) : null;
  const out: Record<string, Buffer> = {};
  for (const scale of [1, 2]) {
    const name = scale === 1 ? "strip.png" : "strip@2x.png";
    const base = strip
      ? sharp(scale === 1 ? strip.png : strip.png_2x)
      : sharp({ create: { width: 375 * scale, height: 123 * scale, channels: 4, background: card.design.background } });
    if (card.kind === "stamps") {
      const overlays: OverlayOptions[] = [];
      if (strip) {
        // Voile de la couleur de fond pour garder les tampons lisibles sur la photo.
        overlays.push({
          input: Buffer.from(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${375 * scale}" height="${123 * scale}"><rect width="100%" height="100%" fill="${card.design.background}" fill-opacity="0.55"/></svg>`,
          ),
        });
      }
      overlays.push({ input: Buffer.from(stampStripSvg(card.design, card.balance, card.required, scale)) });
      out[name] = await base.composite(overlays).png().toBuffer();
    } else if (strip) {
      out[name] = await base.png().toBuffer();
    }
  }
  return out;
}

/** Génère et signe le .pkpass d'une carte client. Les certificats restent côté serveur. */
export async function buildPass(card: MembershipCard, webServiceURL: string) {
  const status = walletStatus();
  if (status.state !== "ready") {
    throw new WalletUnavailableError(
      status.state === "expired"
        ? "Le certificat Apple Wallet a expiré."
        : status.state === "missing"
          ? "Apple Wallet n'est pas configuré sur ce serveur."
          : "Configuration Apple Wallet invalide.",
    );
  }
  const { config } = status;
  const d = card.design;
  const voided = !!card.revokedAt || card.programStatus === "archived";

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: config.passTypeId,
    teamIdentifier: config.teamId,
    serialNumber: card.passSerial,
    authenticationToken: card.passAuthToken,
    webServiceURL,
    organizationName: card.establishment.name,
    description: `${card.name} · ${card.establishment.name}`,
    logoText: d.logoText || card.establishment.name,
    backgroundColor: rgb(d.background),
    foregroundColor: rgb(d.foreground),
    labelColor: rgb(d.label),
    sharingProhibited: true,
    voided,
    // Rappel de proximité : Wallet affiche la carte et ce message sur l'écran verrouillé près de l'établissement.
    ...(card.establishment.nearby && !voided
      ? {
          locations: [
            {
              latitude: card.establishment.nearby.latitude,
              longitude: card.establishment.nearby.longitude,
              relevantText: card.establishment.nearby.message,
            },
          ],
        }
      : {}),
    storeCard: {
      headerFields: [
        {
          key: "balance",
          label: card.kind === "stamps" ? "TAMPONS" : "POINTS",
          value: card.kind === "stamps" ? `${card.balance}/${card.required}` : card.balance,
          changeMessage: card.kind === "stamps" ? "Vous avez maintenant %@ tampons" : "Votre solde : %@ points",
        },
      ],
      primaryFields: card.kind === "points" && !d.stripMediaId ? [{ key: "points", label: "Solde", value: `${card.balance} pts` }] : [],
      secondaryFields: [
        { key: "reward", label: "RÉCOMPENSE", value: card.rewardLabel },
        {
          key: "status",
          label: "PROGRESSION",
          value:
            card.balance >= card.required
              ? "Récompense disponible"
              : card.kind === "stamps"
                ? `Encore ${card.required - card.balance} tampon${card.required - card.balance > 1 ? "s" : ""}`
                : `Encore ${card.required - card.balance} points`,
          changeMessage: "%@",
        },
      ],
      auxiliaryFields: [{ key: "member", label: "TITULAIRE", value: card.customerName }],
      backFields: [
        card.description && { key: "about", label: "La carte", value: card.description },
        card.kind === "points" && card.pointsPerEuro && { key: "earn", label: "Gagner des points", value: `${card.pointsPerEuro} point(s) par euro dépensé.` },
        card.terms && { key: "terms", label: "Conditions", value: card.terms },
        {
          key: "place",
          label: card.establishment.name,
          value: [card.establishment.address, card.establishment.city, card.establishment.phone].filter(Boolean).join("\n") || card.establishment.name,
        },
        { key: "security", label: "Sécurité", value: "Le QR code change après chaque passage. Seul l'établissement peut valider une opération." },
        { key: "illusive", label: "Illusive", value: "Carte de fidélité gérée avec Illusive." },
      ].filter(Boolean),
    },
    barcodes: voided
      ? []
      : [{ format: "PKBarcodeFormatQR", message: await passCode(card.id), messageEncoding: "iso-8859-1" }],
  };

  const files: Record<string, Buffer> = {
    "pass.json": Buffer.from(JSON.stringify(passJson)),
    ...(await icons()),
    ...(await stripImages(card)),
  };
  if (d.logoMediaId) {
    const logo = await getMedia(d.logoMediaId);
    if (logo && logo.establishment_id === card.establishment.id) {
      files["logo.png"] = logo.png;
      files["logo@2x.png"] = logo.png_2x;
    }
  }

  const pass = new PKPass(files, {
    wwdr: config.wwdr,
    signerCert: config.signerCert,
    signerKey: config.signerKey,
    signerKeyPassphrase: config.signerKeyPassphrase,
  });
  return pass.getAsBuffer();
}
