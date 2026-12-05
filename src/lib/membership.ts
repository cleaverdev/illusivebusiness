import "server-only";
import { normalizeDesign, type CardDesign, type ProgramKind, type ProgramStatus } from "./cards";
import { db } from "./db";

/** Tout ce qu'il faut pour afficher une carte client (espace client, pass Wallet). */
export interface MembershipCard {
  id: string;
  customerId: string;
  customerName: string;
  programId: string;
  programStatus: ProgramStatus;
  kind: ProgramKind;
  name: string;
  description: string;
  rewardLabel: string;
  terms: string;
  required: number;
  pointsPerEuro: number | null;
  balance: number;
  design: CardDesign;
  establishment: {
    id: string;
    name: string;
    address: string | null;
    city: string | null;
    phone: string | null;
    /** Rappel de proximité : présent seulement si position et message sont renseignés. */
    nearby: { latitude: number; longitude: number; message: string } | null;
  };
  passSerial: string;
  passAuthToken: string;
  joinedAt: string;
  lastVisitAt: string | null;
  updatedAt: Date;
  revokedAt: string | null;
  appleWallet: boolean;
}

const SELECT = `
  select m.id, m.customer_id, m.stamps, m.points, m.joined_at, m.last_visit_at, m.updated_at, m.revoked_at,
         m.pass_serial, m.pass_auth_token,
         p.id as program_id, p.status as program_status, p.kind,
         v.name, v.description, v.reward_label, v.terms, v.stamps_required, v.points_required, v.points_per_euro, v.design,
         e.id as establishment_id, e.name as establishment_name, e.address, e.city, e.phone, e.latitude, e.longitude, e.nearby_message,
         u.first_name || ' ' || u.last_name as customer_name,
         pl.apple_wallet
    from memberships m
    join programs p on p.id = m.program_id
    join program_versions v on v.id = p.published_version
    join establishments e on e.id = p.establishment_id
    join merchants mc on mc.id = e.merchant_id
    join plans pl on pl.code = mc.plan_code
    join customers c on c.id = m.customer_id
    join users u on u.id = c.user_id`;

function cardFrom(r: Record<string, unknown>): MembershipCard {
  const kind = r.kind as ProgramKind;
  return {
    id: r.id as string,
    customerId: r.customer_id as string,
    customerName: r.customer_name as string,
    programId: r.program_id as string,
    programStatus: r.program_status as ProgramStatus,
    kind,
    name: r.name as string,
    description: r.description as string,
    rewardLabel: r.reward_label as string,
    terms: r.terms as string,
    required: (kind === "stamps" ? r.stamps_required : r.points_required) as number,
    pointsPerEuro: r.points_per_euro === null ? null : Number(r.points_per_euro),
    balance: (kind === "stamps" ? r.stamps : r.points) as number,
    design: normalizeDesign(r.design as never),
    establishment: {
      id: r.establishment_id as string,
      name: r.establishment_name as string,
      address: r.address as string | null,
      city: r.city as string | null,
      phone: r.phone as string | null,
      nearby:
        r.latitude !== null && r.longitude !== null && r.nearby_message
          ? { latitude: r.latitude as number, longitude: r.longitude as number, message: r.nearby_message as string }
          : null,
    },
    passSerial: r.pass_serial as string,
    passAuthToken: r.pass_auth_token as string,
    joinedAt: (r.joined_at as Date).toISOString(),
    lastVisitAt: (r.last_visit_at as Date | null)?.toISOString() ?? null,
    updatedAt: r.updated_at as Date,
    revokedAt: (r.revoked_at as Date | null)?.toISOString() ?? null,
    appleWallet: r.apple_wallet as boolean,
  };
}

export async function cardsForCustomer(customerId: string) {
  const { rows } = await db.query(`${SELECT} where m.customer_id = $1 and m.revoked_at is null order by m.last_visit_at desc nulls last, m.joined_at desc`, [customerId]);
  return rows.map(cardFrom);
}

export async function cardForCustomer(customerId: string, membershipId: string) {
  if (!/^[0-9a-f-]{36}$/.test(membershipId)) return null;
  const { rows } = await db.query(`${SELECT} where m.id = $1 and m.customer_id = $2`, [membershipId, customerId]);
  return rows[0] ? cardFrom(rows[0]) : null;
}

export async function cardBySerial(serial: string) {
  const { rows } = await db.query(`${SELECT} where m.pass_serial = $1`, [serial]);
  return rows[0] ? cardFrom(rows[0]) : null;
}
