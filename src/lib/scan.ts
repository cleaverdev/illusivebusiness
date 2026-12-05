import "server-only";
import { createHmac } from "node:crypto";
import { audit } from "./audit";
import type { ProgramKind } from "./cards";
import { randomToken, sha256 } from "./crypto";
import { db, transaction, type Queryable } from "./db";
import { clientIp } from "./request";
import { scanSecret } from "./secrets";
import type { BusinessSession } from "./session";

/** Préfixe de tous les QR Illusive : le scanner refuse tout autre contenu. */
export const QR_PREFIX = "ILV1.";
const LIVE_TTL_SECONDS = 120;
const INTENT_TTL_SECONDS = 180;
const MAX_SCANS_PER_MINUTE = 40;

// ——— Émission des jetons ———

/** QR affiché dans l'espace client : usage unique, expire au bout de 2 minutes. */
export async function issueLiveToken(membershipId: string) {
  const token = randomToken(24);
  await db.query(
    `insert into scan_tokens (membership_id, kind, token_hash, expires_at)
     values ($1, 'live', $2, now() + make_interval(secs => $3))`,
    [membershipId, sha256(token), LIVE_TTL_SECONDS],
  );
  // Ménage : les anciens jetons non utilisés de cette carte ne servent plus.
  await db.query(
    "delete from scan_tokens where membership_id = $1 and kind = 'live' and consumed_at is null and expires_at < now()",
    [membershipId],
  );
  return { code: QR_PREFIX + token, expiresInSeconds: LIVE_TTL_SECONDS };
}

/** QR imprimé dans le pass Apple Wallet : dérivé de la génération courante, remplacé après usage. */
export async function passCode(membershipId: string, client: Queryable = db) {
  const { rows } = await client.query("select pass_generation from memberships where id = $1", [membershipId]);
  const generation = rows[0].pass_generation as number;
  const token = createHmac("sha256", scanSecret()).update(`pass:${membershipId}:${generation}`).digest("base64url").slice(0, 32);
  await client.query(
    `insert into scan_tokens (membership_id, kind, token_hash) values ($1, 'pass', $2)
     on conflict (token_hash) do nothing`,
    [membershipId, sha256(token)],
  );
  return QR_PREFIX + token;
}

// ——— Lecture par un employé ———

export interface ScanCard {
  intentId: string;
  customerName: string;
  programName: string;
  kind: ProgramKind;
  balance: number;
  required: number;
  rewardLabel: string;
  pointsPerEuro: number | null;
  rewardReady: boolean;
  lastOperations: { kind: string; amount: number; createdAt: string }[];
}

export type ScanResult = { ok: true; card: ScanCard } | { ok: false; error: string };

async function rejected(session: BusinessSession, reason: string, error: string): Promise<ScanResult> {
  await audit({
    userId: session.user.id,
    establishmentId: session.establishment.id,
    action: "scan.rejected",
    details: { reason },
    ip: await clientIp(),
  });
  return { ok: false, error };
}

/** Identifie la carte d'un QR. Ne modifie aucun solde. */
export async function resolveScan(session: BusinessSession, raw: string): Promise<ScanResult> {
  const { rows: rate } = await db.query(
    `select count(*)::int as n from audit_log
      where user_id = $1 and action like 'scan.%' and created_at > now() - interval '1 minute'`,
    [session.user.id],
  );
  if (rate[0].n >= MAX_SCANS_PER_MINUTE) {
    return { ok: false, error: "Trop de scans en une minute. Patientez quelques secondes." };
  }

  const code = raw.trim();
  if (!code.startsWith(QR_PREFIX) || code.length > 80) {
    return rejected(session, "format", "Ce QR code n'est pas une carte Illusive.");
  }

  const { rows } = await db.query(
    `select t.id as token_id, t.kind as token_kind, t.consumed_at, t.expires_at,
            m.id as membership_id, m.stamps, m.points, m.pass_generation,
            p.id as program_id, p.kind, p.status, p.establishment_id,
            v.name as program_name, v.reward_label, v.stamps_required, v.points_required, v.points_per_euro,
            u.first_name || ' ' || u.last_name as customer_name
       from scan_tokens t
       join memberships m on m.id = t.membership_id
       join programs p on p.id = m.program_id
       join program_versions v on v.id = p.published_version
       join customers c on c.id = m.customer_id
       join users u on u.id = c.user_id
      where t.token_hash = $1`,
    [sha256(code.slice(QR_PREFIX.length))],
  );
  const r = rows[0];
  if (!r) return rejected(session, "unknown", "QR code inconnu ou falsifié.");
  if (r.establishment_id !== session.establishment.id)
    return rejected(session, "other_establishment", "Cette carte appartient à un autre établissement.");
  if (r.consumed_at) return rejected(session, "reused", "Ce QR code a déjà été utilisé. Demandez au client d'afficher sa carte à nouveau.");
  if (r.expires_at && r.expires_at < new Date())
    return rejected(session, "expired", "Ce QR code a expiré. Demandez au client d'afficher sa carte à nouveau.");
  if (r.status !== "published") return rejected(session, "archived", "Cette carte n'est plus active.");

  const { rows: intent } = await db.query(
    `insert into scan_intents (scan_token_id, membership_id, staff_member_id, expires_at)
     values ($1, $2, $3, now() + make_interval(secs => $4)) returning id`,
    [r.token_id, r.membership_id, session.staffId, INTENT_TTL_SECONDS],
  );
  const { rows: ops } = await db.query(
    "select kind, amount, created_at from transactions where membership_id = $1 order by created_at desc limit 3",
    [r.membership_id],
  );
  await audit({
    userId: session.user.id,
    establishmentId: session.establishment.id,
    action: "scan.read",
    details: { membershipId: r.membership_id, tokenKind: r.token_kind },
    ip: await clientIp(),
  });

  const kind = r.kind as ProgramKind;
  const balance = kind === "stamps" ? r.stamps : r.points;
  const required = (kind === "stamps" ? r.stamps_required : r.points_required) as number;
  return {
    ok: true,
    card: {
      intentId: intent[0].id,
      customerName: r.customer_name,
      programName: r.program_name,
      kind,
      balance,
      required,
      rewardLabel: r.reward_label,
      pointsPerEuro: r.points_per_euro === null ? null : Number(r.points_per_euro),
      rewardReady: balance >= required,
      lastOperations: ops.map((o) => ({ kind: o.kind, amount: o.amount, createdAt: o.created_at.toISOString() })),
    },
  };
}

// ——— Validation d'une opération ———

export interface ScanAction {
  intentId: string;
  idempotencyKey: string;
  redeem: boolean;
  addStamps: number;
  euros: number;
}

export type ApplyResult =
  | { ok: true; membershipId: string; balance: number; required: number; kind: ProgramKind; summary: string; replay: boolean }
  | { ok: false; error: string };

export class ScanError extends Error {}

/**
 * Applique l'opération confirmée par l'employé. Vérifie côté serveur l'intention, le jeton,
 * les droits et les règles de la carte ; consomme le jeton ; journalise. Idempotent.
 */
export async function applyScan(session: BusinessSession, action: ScanAction): Promise<ApplyResult> {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(action.idempotencyKey)) return { ok: false, error: "Requête invalide." };
  const addStamps = Math.trunc(action.addStamps);
  const euros = Math.round(action.euros * 100) / 100;
  if (addStamps < 0 || addStamps > 10) return { ok: false, error: "Entre 0 et 10 tampons par passage." };
  if (euros < 0 || euros > 10000) return { ok: false, error: "Montant invalide." };

  // Rejeu : la même requête déjà appliquée renvoie le même résultat, sans rien modifier.
  const { rows: previous } = await db.query(
    `select t.membership_id, m.stamps, m.points, p.kind, v.stamps_required, v.points_required
       from transactions t join memberships m on m.id = t.membership_id
       join programs p on p.id = m.program_id join program_versions v on v.id = p.published_version
      where t.idempotency_key = any($1) limit 1`,
    [["redeem", "stamp", "points"].map((s) => `${action.idempotencyKey}:${s}`)],
  );
  if (previous[0]) {
    const p = previous[0];
    return {
      ok: true,
      replay: true,
      membershipId: p.membership_id,
      kind: p.kind,
      balance: p.kind === "stamps" ? p.stamps : p.points,
      required: p.kind === "stamps" ? p.stamps_required : p.points_required,
      summary: "Opération déjà enregistrée.",
    };
  }

  try {
    const result = await transaction(async (client) => {
      const { rows: intents } = await client.query(
        `select i.id, i.membership_id, i.scan_token_id, i.completed_at, i.expires_at, i.staff_member_id
           from scan_intents i where i.id = $1 for update`,
        [action.intentId],
      );
      const intent = intents[0];
      if (!intent || intent.staff_member_id !== session.staffId) throw new ScanError("Scan introuvable. Scannez à nouveau.");
      if (intent.completed_at) throw new ScanError("Ce scan a déjà été validé.");
      if (intent.expires_at < new Date()) throw new ScanError("Le scan a expiré. Scannez à nouveau la carte.");

      const { rows: tokens } = await client.query(
        "select id, kind, consumed_at, expires_at from scan_tokens where id = $1 for update",
        [intent.scan_token_id],
      );
      const token = tokens[0];
      if (!token || token.consumed_at) throw new ScanError("Ce QR code a déjà été utilisé.");

      const { rows: members } = await client.query(
        `select m.id, m.stamps, m.points, p.kind, p.status, p.establishment_id, p.published_version,
                v.stamps_required, v.points_required, v.points_per_euro, v.reward_label
           from memberships m join programs p on p.id = m.program_id
           join program_versions v on v.id = p.published_version
          where m.id = $1 for update of m`,
        [intent.membership_id],
      );
      const m = members[0];
      if (!m || m.establishment_id !== session.establishment.id) throw new ScanError("Carte introuvable.");
      if (m.status !== "published") throw new ScanError("Cette carte n'est plus active.");

      const kind = m.kind as ProgramKind;
      const required = (kind === "stamps" ? m.stamps_required : m.points_required) as number;
      let balance = kind === "stamps" ? (m.stamps as number) : (m.points as number);
      const ops: { kind: string; amount: number; suffix: string }[] = [];
      const parts: string[] = [];

      if (action.redeem) {
        if (balance < required) throw new ScanError("La récompense n'est pas encore atteinte.");
        balance -= required;
        ops.push({ kind: "reward_redeem", amount: required, suffix: "redeem" });
        parts.push(`Récompense remise : ${m.reward_label}`);
      }
      if (kind === "stamps" && addStamps > 0) {
        balance += addStamps;
        ops.push({ kind: "stamp_add", amount: addStamps, suffix: "stamp" });
        parts.push(`+${addStamps} tampon${addStamps > 1 ? "s" : ""}`);
      }
      if (kind === "points" && euros > 0) {
        const points = Math.floor(euros * Number(m.points_per_euro));
        if (points > 0) {
          balance += points;
          ops.push({ kind: "points_credit", amount: points, suffix: "points" });
          parts.push(`+${points} point${points > 1 ? "s" : ""}`);
        }
      }
      if (ops.length === 0) throw new ScanError("Aucune opération à valider.");

      let running = kind === "stamps" ? (m.stamps as number) : (m.points as number);
      for (const op of ops) {
        running += op.kind === "reward_redeem" ? -op.amount : op.amount;
        await client.query(
          `insert into transactions (membership_id, program_version_id, staff_member_id, scan_intent_id, kind, amount, balance_after, idempotency_key)
           values ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [m.id, m.published_version, session.staffId, intent.id, op.kind, op.amount, running, `${action.idempotencyKey}:${op.suffix}`],
        );
      }
      await client.query(
        `update memberships set ${kind === "stamps" ? "stamps" : "points"} = $2, last_visit_at = now(), updated_at = now(),
                pass_generation = pass_generation + case when $3 then 1 else 0 end
          where id = $1`,
        [m.id, balance, token.kind === "pass"],
      );
      await client.query("update scan_tokens set consumed_at = now() where id = $1", [token.id]);
      await client.query("update scan_intents set completed_at = now() where id = $1", [intent.id]);
      await audit(
        {
          userId: session.user.id,
          establishmentId: session.establishment.id,
          action: "scan.apply",
          details: { membershipId: m.id, operations: ops.map((o) => `${o.kind}:${o.amount}`), balanceAfter: balance },
          ip: await clientIp(),
        },
        client,
      );
      return { membershipId: m.id as string, balance, required, kind, summary: parts.join(" · ") };
    });
    return { ok: true, replay: false, ...result };
  } catch (error) {
    if (error instanceof ScanError) return { ok: false, error: error.message };
    if ((error as { code?: string }).code === "23505") return { ok: false, error: "Opération déjà enregistrée." };
    throw error;
  }
}

// ——— Annulation d'une erreur au comptoir ———

/** Délai pendant lequel l'employé peut annuler le passage qu'il vient de valider. */
export const UNDO_WINDOW_SECONDS = 120;

export type UndoResult = { ok: true; membershipId: string; balance: number } | { ok: false; error: string };

/**
 * Annule un passage qui vient d'être validé (tampon en trop, mauvais client…). Réservé à l'employé qui l'a
 * validé, dans les 2 minutes, et seulement si rien d'autre n'a été enregistré sur cette carte depuis :
 * le solde revient exactement à sa valeur d'avant. Les opérations sont retirées de l'historique et
 * l'annulation est conservée dans le journal d'audit.
 */
export async function undoScan(session: BusinessSession, intentId: string): Promise<UndoResult> {
  if (!/^[0-9a-f-]{36}$/i.test(intentId)) return { ok: false, error: "Requête invalide." };
  try {
    return await transaction(async (client) => {
      const { rows: ops } = await client.query(
        `select t.id, t.membership_id, t.kind, t.amount, t.balance_after, t.created_at, t.staff_member_id, p.kind as program_kind,
                p.establishment_id
           from transactions t join memberships m on m.id = t.membership_id join programs p on p.id = m.program_id
          where t.scan_intent_id = $1
          order by t.created_at, t.id`,
        [intentId],
      );
      if (ops.length === 0) throw new ScanError("Passage introuvable ou déjà annulé.");
      const first = ops[0];
      if (first.staff_member_id !== session.staffId || first.establishment_id !== session.establishment.id) {
        throw new ScanError("Seule la personne qui a validé ce passage peut l'annuler.");
      }
      if (Date.now() - new Date(first.created_at).getTime() > UNDO_WINDOW_SECONDS * 1000) {
        throw new ScanError("Le délai de 2 minutes est dépassé : ce passage ne peut plus être annulé.");
      }

      await client.query("select 1 from memberships where id = $1 for update", [first.membership_id]);
      const { rows: later } = await client.query(
        `select 1 from transactions where membership_id = $1 and (scan_intent_id is distinct from $2) and created_at >= $3 limit 1`,
        [first.membership_id, intentId, first.created_at],
      );
      if (later[0]) throw new ScanError("Un autre passage a été enregistré sur cette carte depuis : annulation impossible.");

      const before = (first.balance_after as number) - (first.kind === "reward_redeem" ? -first.amount : first.amount);
      const column = first.program_kind === "stamps" ? "stamps" : "points";
      await client.query("delete from transactions where scan_intent_id = $1", [intentId]);
      await client.query(
        `update memberships set ${column} = $2, updated_at = now(), pass_generation = pass_generation + 1,
                last_visit_at = (select max(created_at) from transactions where membership_id = $1)
          where id = $1`,
        [first.membership_id, before],
      );
      await audit(
        {
          userId: session.user.id,
          establishmentId: session.establishment.id,
          action: "scan.undo",
          details: { membershipId: first.membership_id, operations: ops.map((o) => `${o.kind}:${o.amount}`), balanceAfter: before },
          ip: await clientIp(),
        },
        client,
      );
      return { ok: true as const, membershipId: first.membership_id as string, balance: before };
    });
  } catch (error) {
    if (error instanceof ScanError) return { ok: false, error: error.message };
    throw error;
  }
}
