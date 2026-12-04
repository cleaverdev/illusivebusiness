import type Stripe from "stripe";
import { audit } from "@/lib/audit";
import { stripe, syncSubscription } from "@/lib/billing";
import { db } from "@/lib/db";

/** Webhook Stripe : signature vérifiée, chaque événement traité une seule fois. */
export async function POST(req: Request) {
  const s = stripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !secret) return new Response("Stripe non configuré", { status: 503 });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return new Response("Signature manquante", { status: 400 });

  let event: Stripe.Event;
  try {
    event = s.webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return new Response("Signature invalide", { status: 400 });
  }

  const { rowCount } = await db.query(
    "insert into stripe_events (id, type) values ($1, $2) on conflict do nothing",
    [event.id, event.type],
  );
  if (!rowCount) return Response.json({ received: true, duplicate: true });

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const checkout = event.data.object;
        if (checkout.subscription) {
          const id = typeof checkout.subscription === "string" ? checkout.subscription : checkout.subscription.id;
          await syncSubscription(await s.subscriptions.retrieve(id));
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(event.data.object);
        break;
      case "invoice.payment_failed": {
        const invoice = event.data.object;
        await audit({ action: "billing.payment_failed", details: { customer: invoice.customer, invoice: invoice.id } });
        break;
      }
    }
  } catch (error) {
    // L'événement sera renvoyé par Stripe : on le retire pour pouvoir le retraiter.
    await db.query("delete from stripe_events where id = $1", [event.id]);
    throw error;
  }
  return Response.json({ received: true });
}
