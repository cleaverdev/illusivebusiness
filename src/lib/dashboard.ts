import "server-only";
import { db } from "./db";

export const PERIODS = [7, 30, 90] as const;
export type PeriodDays = (typeof PERIODS)[number];

export function parsePeriod(value: string | string[] | undefined): PeriodDays {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return (PERIODS as readonly number[]).includes(n) ? (n as PeriodDays) : 30;
}

export interface Metric {
  value: number;
  previous: number;
}

export interface DashboardData {
  periodDays: PeriodDays;
  publishedPrograms: number;
  activeCustomers: Metric;
  visits: Metric;
  /** Part (0–1) des clients de la période déjà venus avant la période. */
  returnRate: Metric;
  rewardsRedeemed: Metric;
  dailyVisits: { day: string; visits: number }[];
  rewardsReadyCount: number;
  rewardsReady: {
    membershipId: string;
    customerId: string;
    customerName: string;
    programName: string;
    rewardLabel: string;
    stamps: number;
    stampsRequired: number;
    lastVisitAt: string | null;
  }[];
  recentOperations: {
    id: string;
    createdAt: string;
    customerId: string;
    programKind: "stamps" | "points";
    customerName: string;
    programName: string;
    kind: "stamp_add" | "points_credit" | "points_debit" | "reward_redeem";
    amount: number;
    staffName: string | null;
    stamps: number;
    stampsRequired: number | null;
  }[];
}

const VISIT_KINDS = "('stamp_add', 'points_credit', 'reward_redeem')";
const TZ = "Europe/Paris";

export async function getDashboard(establishmentId: string, periodDays: PeriodDays): Promise<DashboardData> {
  const [programs, metrics, daily, readyCount, ready, recent] = await Promise.all([
    db.query(
      "select count(*)::int as n from programs where establishment_id = $1 and status = 'published'",
      [establishmentId],
    ),
    db.query(
      `with scoped as (
         select t.kind, t.created_at, m.customer_id
           from transactions t
           join memberships m on m.id = t.membership_id
           join programs p on p.id = m.program_id
          where p.establishment_id = $1
            and t.created_at > now() - make_interval(days => $2 * 2)
       ),
       windows as (
         select *, case when created_at > now() - make_interval(days => $2) then 'cur' else 'prev' end as w
           from scoped
       ),
       firsts as (
         select m.customer_id, min(t.created_at) as first_visit
           from transactions t
           join memberships m on m.id = t.membership_id
           join programs p on p.id = m.program_id
          where p.establishment_id = $1 and t.kind in ${VISIT_KINDS}
          group by m.customer_id
       ),
       per_window as (
         select w,
                count(distinct customer_id) as active,
                count(*) filter (where kind in ${VISIT_KINDS}) as visits,
                count(*) filter (where kind = 'reward_redeem') as redeemed
           from windows group by w
       ),
       returners as (
         select w.w,
                count(distinct w.customer_id) filter (
                  where f.first_visit <= now() - make_interval(days => $2 * case when w.w = 'cur' then 1 else 2 end)
                ) as returning_customers,
                count(distinct w.customer_id) as customers
           from windows w join firsts f on f.customer_id = w.customer_id
          where w.kind in ${VISIT_KINDS}
          group by w.w
       )
       select p.w, p.active::int, p.visits::int, p.redeemed::int,
              coalesce(r.returning_customers, 0)::int as returning_customers,
              coalesce(r.customers, 0)::int as customers
         from per_window p left join returners r on r.w = p.w`,
      [establishmentId, periodDays],
    ),
    db.query(
      `select to_char(d.day, 'YYYY-MM-DD') as day, count(t.id)::int as visits
         from generate_series(
                (now() at time zone $3)::date - ($2 - 1),
                (now() at time zone $3)::date,
                interval '1 day') as d(day)
         left join (
           select t.id, (t.created_at at time zone $3)::date as day
             from transactions t
             join memberships m on m.id = t.membership_id
             join programs p on p.id = m.program_id
            where p.establishment_id = $1 and t.kind in ${VISIT_KINDS}
              and t.created_at > now() - make_interval(days => $2 + 1)
         ) t on t.day = d.day::date
        group by d.day order by d.day`,
      [establishmentId, periodDays, TZ],
    ),
    db.query(
      `select count(*)::int as n
         from memberships m join programs p on p.id = m.program_id
         join program_versions v on v.id = p.published_version
        where p.establishment_id = $1 and p.status = 'published' and m.revoked_at is null
          and ((p.kind = 'stamps' and m.stamps >= v.stamps_required) or (p.kind = 'points' and m.points >= v.points_required))`,
      [establishmentId],
    ),
    db.query(
      `select m.id, c.id as customer_id, u.first_name || ' ' || u.last_name as customer_name, v.name as program_name,
              v.reward_label, case when p.kind = 'stamps' then m.stamps else m.points end as stamps,
              case when p.kind = 'stamps' then v.stamps_required else v.points_required end as stamps_required,
              m.last_visit_at
         from memberships m
         join programs p on p.id = m.program_id
         join program_versions v on v.id = p.published_version
         join customers c on c.id = m.customer_id
         join users u on u.id = c.user_id
        where p.establishment_id = $1 and p.status = 'published' and m.revoked_at is null
          and ((p.kind = 'stamps' and m.stamps >= v.stamps_required) or (p.kind = 'points' and m.points >= v.points_required))
        order by m.last_visit_at desc nulls last
        limit 5`,
      [establishmentId],
    ),
    db.query(
      `select t.id, t.created_at, t.kind, t.amount, c.id as customer_id,
              u.first_name || ' ' || u.last_name as customer_name,
              coalesce(tv.name, v.name) as program_name, p.kind as program_kind,
              case when p.kind = 'stamps' then v.stamps_required else v.points_required end as stamps_required,
              case when p.kind = 'stamps' then m.stamps else m.points end as stamps,
              su.first_name as staff_name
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
        order by t.created_at desc
        limit 8`,
      [establishmentId],
    ),
  ]);

  const byWindow = Object.fromEntries(metrics.rows.map((r) => [r.w, r]));
  const cur = byWindow.cur ?? {};
  const prev = byWindow.prev ?? {};
  const rate = (r: { returning_customers?: number; customers?: number }) =>
    r.customers ? (r.returning_customers ?? 0) / r.customers : 0;

  return {
    periodDays,
    publishedPrograms: programs.rows[0].n,
    activeCustomers: { value: cur.active ?? 0, previous: prev.active ?? 0 },
    visits: { value: cur.visits ?? 0, previous: prev.visits ?? 0 },
    returnRate: { value: rate(cur), previous: rate(prev) },
    rewardsRedeemed: { value: cur.redeemed ?? 0, previous: prev.redeemed ?? 0 },
    dailyVisits: daily.rows,
    rewardsReadyCount: readyCount.rows[0].n,
    rewardsReady: ready.rows.map((r) => ({
      membershipId: r.id,
      customerId: r.customer_id,
      customerName: r.customer_name,
      programName: r.program_name,
      rewardLabel: r.reward_label,
      stamps: r.stamps,
      stampsRequired: r.stamps_required,
      lastVisitAt: r.last_visit_at?.toISOString() ?? null,
    })),
    recentOperations: recent.rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at.toISOString(),
      customerId: r.customer_id,
      programKind: r.program_kind,
      customerName: r.customer_name,
      programName: r.program_name,
      kind: r.kind,
      amount: r.amount,
      staffName: r.staff_name,
      stamps: r.stamps,
      stampsRequired: r.stamps_required,
    })),
  };
}
