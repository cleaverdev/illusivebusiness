import "server-only";
import { audit } from "./audit";
import { shortCode } from "./crypto";
import { transaction } from "./db";
import { trialSettings } from "./platform";
import { clientIp } from "./request";

/** Types de commerce proposés à l'accueil (mêmes valeurs dans l'app iPhone). */
export const BUSINESS_TYPES = ["cafe", "boulangerie", "restaurant", "beaute", "boutique", "autre"] as const;
/** Origines du contact proposées à l'accueil. */
export const REFERRAL_SOURCES = ["bouche_a_oreille", "instagram", "tiktok", "google", "commercant", "autre"] as const;

const pick = <T extends readonly string[]>(list: T, value: unknown) =>
  typeof value === "string" && (list as readonly string[]).includes(value) ? value : null;

/** Crée le commerce, son premier établissement et le propriétaire, avec la période d'essai. */
export async function createMerchant(
  userId: string,
  input: { business: string; city: string; businessType?: unknown; referralSource?: unknown },
) {
  const trial = await trialSettings();
  const ip = await clientIp();
  return transaction(async (client) => {
    const { rows: merchant } = await client.query(
      `insert into merchants (name, plan_code, subscription_status, trial_ends_at, business_type, referral_source)
       values ($1, $2, 'trialing', now() + make_interval(days => $3), $4, $5) returning id`,
      [input.business, trial.plan, trial.days, pick(BUSINESS_TYPES, input.businessType), pick(REFERRAL_SOURCES, input.referralSource)],
    );
    const { rows: etab } = await client.query(
      "insert into establishments (merchant_id, name, city, join_code) values ($1, $2, $3, $4) returning id",
      [merchant[0].id, input.business, input.city || null, shortCode(8)],
    );
    await client.query("insert into staff_members (establishment_id, user_id, role) values ($1, $2, 'owner')", [
      etab[0].id,
      userId,
    ]);
    await audit(
      { userId, establishmentId: etab[0].id, action: "merchant.create", details: { trialDays: trial.days, plan: trial.plan }, ip },
      client,
    );
    return { merchantId: merchant[0].id as string, establishmentId: etab[0].id as string };
  });
}
