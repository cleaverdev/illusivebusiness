import "server-only";
import { db } from "./db";

export interface Plan {
  code: string;
  name: string;
  description: string;
  monthlyPriceCents: number;
  currency: string;
  stripePriceId: string | null;
  maxEstablishments: number | null;
  maxPrograms: number | null;
  maxStaff: number | null;
  maxCustomers: number | null;
  appleWallet: boolean;
  isPublic: boolean;
  sortOrder: number;
}

function planFrom(r: Record<string, unknown>): Plan {
  return {
    code: r.code as string,
    name: r.name as string,
    description: r.description as string,
    monthlyPriceCents: r.monthly_price_cents as number,
    currency: r.currency as string,
    stripePriceId: r.stripe_price_id as string | null,
    maxEstablishments: r.max_establishments as number | null,
    maxPrograms: r.max_programs as number | null,
    maxStaff: r.max_staff as number | null,
    maxCustomers: r.max_customers as number | null,
    appleWallet: r.apple_wallet as boolean,
    isPublic: r.is_public as boolean,
    sortOrder: r.sort_order as number,
  };
}

export async function listPlans(opts: { publicOnly?: boolean } = {}) {
  const { rows } = await db.query(
    `select * from plans ${opts.publicOnly ? "where is_public" : ""} order by sort_order, code`,
  );
  return rows.map(planFrom);
}

export async function getPlan(code: string) {
  const { rows } = await db.query("select * from plans where code = $1", [code]);
  return rows[0] ? planFrom(rows[0]) : null;
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const { rows } = await db.query("select value from platform_settings where key = $1", [key]);
  return rows[0] ? (rows[0].value as T) : fallback;
}

export async function setSetting(key: string, value: unknown) {
  await db.query(
    `insert into platform_settings (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

export async function trialSettings() {
  const [days, plan] = await Promise.all([getSetting<number>("trial_days", 14), getSetting<string>("trial_plan", "pro")]);
  return { days, plan };
}

const money = (currency: string) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: currency.toUpperCase(), minimumFractionDigits: 0, maximumFractionDigits: 2 });

export function formatPrice(cents: number, currency = "eur") {
  return money(currency).format(cents / 100);
}
