import "server-only";
import Stripe from "stripe";
import { audit } from "./audit";
import { db } from "./db";
import { getPlan } from "./platform";
import { appUrl } from "./request";
import type { BusinessSession, SubscriptionStatus } from "./session";

let client: Stripe | null = null;

/** Client Stripe, ou null si STRIPE_SECRET_KEY n'est pas défini. */
export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  client ??= new Stripe(key);
  return client;
}

export class BillingError extends Error {}

async function ensureCustomer(s: Stripe, session: BusinessSession) {
  const { rows } = await db.query("select name, stripe_customer_id from merchants where id = $1", [session.merchantId]);
  if (rows[0].stripe_customer_id) return rows[0].stripe_customer_id as string;
  const customer = await s.customers.create({
    email: session.user.email,
    name: rows[0].name,
    metadata: { merchant_id: session.merchantId },
  });
  await db.query("update merchants set stripe_customer_id = $2 where id = $1", [session.merchantId, customer.id]);
  return customer.id;
}

/** Ouvre Stripe Checkout pour souscrire à une formule ; l'essai en cours est conservé. */
export async function createCheckout(session: BusinessSession, planCode: string) {
  const s = stripe();
  if (!s) throw new BillingError("Le paiement n'est pas encore configuré sur Illusive.");
  const plan = await getPlan(planCode);
  if (!plan || !plan.isPublic) throw new BillingError("Formule introuvable.");
  if (!plan.stripePriceId) throw new BillingError(`La formule ${plan.name} n'est pas encore disponible à la souscription.`);

  const customer = await ensureCustomer(s, session);
  const base = await appUrl();
  const trialEnd = session.billing.trialEndsAt ? new Date(session.billing.trialEndsAt) : null;
  const keepTrial = session.billing.status === "trialing" && trialEnd && trialEnd.getTime() > Date.now() + 48 * 3600_000;

  const checkout = await s.checkout.sessions.create({
    mode: "subscription",
    customer,
    line_items: [{ price: plan.stripePriceId, quantity: 1 }],
    success_url: `${base}/business/reglages/abonnement?paiement=ok`,
    cancel_url: `${base}/business/reglages/abonnement`,
    locale: "fr",
    allow_promotion_codes: true,
    client_reference_id: session.merchantId,
    subscription_data: {
      metadata: { merchant_id: session.merchantId, plan_code: plan.code },
      ...(keepTrial ? { trial_end: Math.floor(trialEnd!.getTime() / 1000) } : {}),
    },
    metadata: { merchant_id: session.merchantId, plan_code: plan.code },
  });
  await audit({ userId: session.user.id, establishmentId: session.establishment.id, action: "billing.checkout", details: { plan: plan.code } });
  return checkout.url!;
}

export async function createPortal(session: BusinessSession) {
  const s = stripe();
  if (!s) throw new BillingError("Le paiement n'est pas encore configuré sur Illusive.");
  const customer = await ensureCustomer(s, session);
  const portal = await s.billingPortal.sessions.create({
    customer,
    return_url: `${await appUrl()}/business/reglages/abonnement`,
    locale: "fr",
  });
  return portal.url;
}

const STATUS_MAP: Record<string, SubscriptionStatus> = {
  trialing: "trialing",
  active: "active",
  past_due: "past_due",
  canceled: "canceled",
  unpaid: "unpaid",
  incomplete: "incomplete",
  incomplete_expired: "canceled",
  paused: "canceled",
};

/** Recopie l'état d'un abonnement Stripe sur le commerçant. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const merchantId = sub.metadata?.merchant_id;
  const priceId = sub.items.data[0]?.price.id;
  const { rows: plan } = await db.query("select code from plans where stripe_price_id = $1", [priceId]);
  const item = sub.items.data[0] as Stripe.SubscriptionItem & { current_period_end?: number };
  const periodEnd =
    item?.current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end ?? null;

  const where = merchantId ? "id = $1" : "stripe_customer_id = $1";
  await db.query(
    `update merchants set
        subscription_status = $2,
        stripe_subscription_id = $3,
        current_period_end = $4,
        trial_ends_at = coalesce($5, trial_ends_at),
        plan_code = coalesce($6, plan_code)
      where ${where}`,
    [
      merchantId ?? (typeof sub.customer === "string" ? sub.customer : sub.customer.id),
      STATUS_MAP[sub.status] ?? "incomplete",
      sub.id,
      periodEnd ? new Date(periodEnd * 1000) : null,
      sub.trial_end ? new Date(sub.trial_end * 1000) : null,
      plan[0]?.code ?? null,
    ],
  );
}
