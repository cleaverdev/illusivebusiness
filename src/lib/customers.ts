import "server-only";
import type { ProgramKind } from "./cards";
import { db } from "./db";

export const PAGE_SIZE = 25;

export interface CustomerRow {
  id: string;
  name: string;
  email: string;
  cards: number;
  visits: number;
  lastVisitAt: string | null;
  joinedAt: string;
  rewardReady: boolean;
}

export type CustomerFilter = "all" | "recompense" | "inactifs" | "nouveaux";

/** Clients ayant au moins une carte dans l'établissement. */
export async function listCustomers(
  establishmentId: string,
  opts: { q?: string; filter?: CustomerFilter; page?: number },
): Promise<{ rows: CustomerRow[]; total: number }> {
  const page = Math.max(1, opts.page ?? 1);
  const q = (opts.q ?? "").trim();
  const having = {
    all: "",
    recompense: "having bool_or(ready)",
    inactifs: "having max(last_visit_at) is null or max(last_visit_at) < now() - interval '60 days'",
    nouveaux: "having min(joined_at) > now() - interval '30 days'",
  }[opts.filter ?? "all"];

  const { rows } = await db.query(
    `with members as (
       select c.id, u.first_name || ' ' || u.last_name as name, u.email::text as email,
              m.id as membership_id, m.last_visit_at, m.joined_at,
              case when p.kind = 'stamps' then m.stamps >= v.stamps_required else m.points >= v.points_required end
                and p.status = 'published' as ready
         from memberships m
         join programs p on p.id = m.program_id
         join program_versions v on v.id = p.published_version
         join customers c on c.id = m.customer_id
         join users u on u.id = c.user_id
        where p.establishment_id = $1 and m.revoked_at is null
          and ($2 = '' or (u.first_name || ' ' || u.last_name || ' ' || u.email) ilike '%' || $2 || '%')
     ),
     grouped as (
       select id, name, email, count(*)::int as cards, max(last_visit_at) as last_visit_at,
              min(joined_at) as joined_at, bool_or(ready) as reward_ready,
              array_agg(membership_id) as membership_ids
         from members group by id, name, email ${having}
     )
     select g.*, count(*) over ()::int as total,
            (select count(*)::int from transactions t
              where t.membership_id = any(g.membership_ids) and t.kind in ('stamp_add', 'points_credit')) as visits
       from grouped g
      order by g.last_visit_at desc nulls last, g.joined_at desc
      limit $3 offset $4`,
    [establishmentId, q.replace(/[%_\\]/g, "\\$&"), PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );
  return {
    total: rows[0]?.total ?? 0,
    rows: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      cards: r.cards,
      visits: r.visits,
      lastVisitAt: r.last_visit_at?.toISOString() ?? null,
      joinedAt: r.joined_at.toISOString(),
      rewardReady: r.reward_ready,
    })),
  };
}

export interface CustomerDetail {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  memberships: {
    id: string;
    programName: string;
    programStatus: string;
    kind: ProgramKind;
    balance: number;
    required: number;
    rewardLabel: string;
    joinedAt: string;
    lastVisitAt: string | null;
    revokedAt: string | null;
  }[];
  history: OperationRow[];
}

export async function getCustomer(establishmentId: string, customerId: string): Promise<CustomerDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(customerId)) return null;
  const { rows } = await db.query(
    `select m.id, m.joined_at, m.last_visit_at, m.revoked_at, m.stamps, m.points, p.kind, p.status,
            v.name, v.reward_label, v.stamps_required, v.points_required,
            u.first_name || ' ' || u.last_name as customer_name, u.email::text as email, c.phone
       from memberships m
       join programs p on p.id = m.program_id
       join program_versions v on v.id = p.published_version
       join customers c on c.id = m.customer_id
       join users u on u.id = c.user_id
      where p.establishment_id = $1 and m.customer_id = $2
      order by m.joined_at`,
    [establishmentId, customerId],
  );
  if (rows.length === 0) return null;
  const { rows: history } = await listOperations(establishmentId, { customerId, pageSize: 100 });
  return {
    id: customerId,
    name: rows[0].customer_name,
    email: rows[0].email,
    phone: rows[0].phone,
    memberships: rows.map((r) => ({
      id: r.id,
      programName: r.name,
      programStatus: r.status,
      kind: r.kind,
      balance: r.kind === "stamps" ? r.stamps : r.points,
      required: r.kind === "stamps" ? r.stamps_required : r.points_required,
      rewardLabel: r.reward_label,
      joinedAt: r.joined_at.toISOString(),
      lastVisitAt: r.last_visit_at?.toISOString() ?? null,
      revokedAt: r.revoked_at?.toISOString() ?? null,
    })),
    history,
  };
}

// ——— Opérations ———

export type OperationKind = "stamp_add" | "points_credit" | "points_debit" | "reward_redeem";

export interface OperationRow {
  id: string;
  createdAt: string;
  kind: OperationKind;
  amount: number;
  balanceAfter: number;
  customerId: string;
  customerName: string;
  programName: string;
  programVersion: number | null;
  programKind: ProgramKind;
  staffName: string | null;
}

export async function listOperations(
  establishmentId: string,
  opts: { page?: number; pageSize?: number; kind?: string; staffId?: string; customerId?: string; from?: string; to?: string },
): Promise<{ rows: OperationRow[]; total: number }> {
  const pageSize = opts.pageSize ?? 50;
  const page = Math.max(1, opts.page ?? 1);
  const kinds = ["stamp_add", "points_credit", "points_debit", "reward_redeem"];
  const date = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);
  const { rows } = await db.query(
    `select t.id, t.created_at, t.kind, t.amount, t.balance_after, c.id as customer_id,
            u.first_name || ' ' || u.last_name as customer_name,
            coalesce(tv.name, v.name) as program_name, tv.version, p.kind as program_kind,
            su.first_name || ' ' || su.last_name as staff_name,
            count(*) over ()::int as total
       from transactions t
       join memberships m on m.id = t.membership_id
       join programs p on p.id = m.program_id
       join program_versions v on v.id = p.published_version
       left join program_versions tv on tv.id = t.program_version_id
       join customers c on c.id = m.customer_id
       join users u on u.id = c.user_id
       left join staff_members s on s.id = t.staff_member_id
       left join users su on su.id = s.user_id
      where p.establishment_id = $1
        and ($2::text is null or t.kind = $2)
        and ($3::uuid is null or t.staff_member_id = $3)
        and ($4::uuid is null or c.id = $4)
        and ($5::date is null or t.created_at >= ($5::date at time zone 'Europe/Paris'))
        and ($6::date is null or t.created_at < (($6::date + 1) at time zone 'Europe/Paris'))
      order by t.created_at desc
      limit $7 offset $8`,
    [
      establishmentId,
      kinds.includes(opts.kind ?? "") ? opts.kind : null,
      opts.staffId && /^[0-9a-f-]{36}$/.test(opts.staffId) ? opts.staffId : null,
      opts.customerId ?? null,
      date(opts.from),
      date(opts.to),
      pageSize,
      (page - 1) * pageSize,
    ],
  );
  return {
    total: rows[0]?.total ?? 0,
    rows: rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at.toISOString(),
      kind: r.kind,
      amount: r.amount,
      balanceAfter: r.balance_after,
      customerId: r.customer_id,
      customerName: r.customer_name,
      programName: r.program_name,
      programVersion: r.version,
      programKind: r.program_kind,
      staffName: r.staff_name,
    })),
  };
}

export function operationLabel(kind: OperationKind, amount: number) {
  switch (kind) {
    case "stamp_add":
      return amount > 1 ? `+${amount} tampons` : "+1 tampon";
    case "points_credit":
      return `+${amount} points`;
    case "points_debit":
      return `−${amount} points`;
    case "reward_redeem":
      return "Récompense remise";
  }
}
