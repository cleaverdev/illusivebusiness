import "server-only";
import { db } from "./db";
import type { PeriodDays } from "./dashboard";

const TZ = "Europe/Paris";
const VISITS = "('stamp_add', 'points_credit')";

export interface StatsDetail {
  programs: { id: string; name: string; status: string; members: number; newMembers: number; visits: number; rewards: number }[];
  weekdays: { label: string; visits: number }[];
  hours: { hour: number; visits: number }[];
  staff: { name: string; operations: number; rewards: number }[];
  newCustomers: number;
  totalCustomers: number;
}

const WEEKDAYS = ["Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam.", "Dim."];

export async function getStats(establishmentId: string, days: PeriodDays): Promise<StatsDetail> {
  const [programs, weekdays, hours, staff, customers] = await Promise.all([
    db.query(
      `select p.id, p.status, v.name,
              (select count(*)::int from memberships m where m.program_id = p.id and m.revoked_at is null) as members,
              (select count(*)::int from memberships m where m.program_id = p.id and m.joined_at > now() - make_interval(days => $2)) as new_members,
              (select count(*)::int from transactions t join memberships m on m.id = t.membership_id
                where m.program_id = p.id and t.kind in ${VISITS} and t.created_at > now() - make_interval(days => $2)) as visits,
              (select count(*)::int from transactions t join memberships m on m.id = t.membership_id
                where m.program_id = p.id and t.kind = 'reward_redeem' and t.created_at > now() - make_interval(days => $2)) as rewards
         from programs p join program_versions v on v.id = p.published_version
        where p.establishment_id = $1
        order by visits desc`,
      [establishmentId, days],
    ),
    db.query(
      `select extract(isodow from t.created_at at time zone $3)::int as d, count(*)::int as n
         from transactions t join memberships m on m.id = t.membership_id join programs p on p.id = m.program_id
        where p.establishment_id = $1 and t.kind in ${VISITS} and t.created_at > now() - make_interval(days => $2)
        group by d`,
      [establishmentId, days, TZ],
    ),
    db.query(
      `select extract(hour from t.created_at at time zone $3)::int as h, count(*)::int as n
         from transactions t join memberships m on m.id = t.membership_id join programs p on p.id = m.program_id
        where p.establishment_id = $1 and t.kind in ${VISITS} and t.created_at > now() - make_interval(days => $2)
        group by h`,
      [establishmentId, days, TZ],
    ),
    db.query(
      `select u.first_name || ' ' || u.last_name as name,
              count(*)::int as operations, count(*) filter (where t.kind = 'reward_redeem')::int as rewards
         from transactions t
         join memberships m on m.id = t.membership_id join programs p on p.id = m.program_id
         join staff_members s on s.id = t.staff_member_id join users u on u.id = s.user_id
        where p.establishment_id = $1 and t.created_at > now() - make_interval(days => $2)
        group by u.id, name order by operations desc`,
      [establishmentId, days],
    ),
    db.query(
      `select count(distinct m.customer_id)::int as total,
              count(distinct m.customer_id) filter (where m.joined_at > now() - make_interval(days => $2))::int as fresh
         from memberships m join programs p on p.id = m.program_id
        where p.establishment_id = $1 and m.revoked_at is null`,
      [establishmentId, days],
    ),
  ]);

  const byDay = new Map(weekdays.rows.map((r) => [r.d, r.n]));
  const byHour = new Map(hours.rows.map((r) => [r.h, r.n]));
  const hourList = hours.rows.map((r) => r.h as number);
  const minH = hourList.length ? Math.min(...hourList) : 9;
  const maxH = hourList.length ? Math.max(...hourList) : 19;

  return {
    programs: programs.rows.map((r) => ({
      id: r.id,
      name: r.name,
      status: r.status,
      members: r.members,
      newMembers: r.new_members,
      visits: r.visits,
      rewards: r.rewards,
    })),
    weekdays: WEEKDAYS.map((label, i) => ({ label, visits: byDay.get(i + 1) ?? 0 })),
    hours: Array.from({ length: maxH - minH + 1 }, (_, i) => ({ hour: minH + i, visits: byHour.get(minH + i) ?? 0 })),
    staff: staff.rows,
    newCustomers: customers.rows[0].fresh,
    totalCustomers: customers.rows[0].total,
  };
}
