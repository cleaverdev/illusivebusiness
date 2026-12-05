import { after } from "next/server";
import { businessAuth, businessError } from "@/lib/app-api/business";
import { body, json } from "@/lib/app-api/http";
import { updateNearby } from "@/lib/establishments";
import { clientIp } from "@/lib/request";
import { pushEstablishmentUpdate } from "@/lib/wallet/apns";

/** Rappel de proximité Apple Wallet : { enabled, message, latitude, longitude }. */
export async function PUT(req: Request) {
  const auth = await businessAuth(req, "settings.manage");
  if (!auth.ok) return auth.response;
  const b = await body(req);
  try {
    await updateNearby(auth.session, { enabled: b.enabled, message: b.message, latitude: b.latitude, longitude: b.longitude }, await clientIp());
  } catch (e) {
    return businessError(e);
  }
  const id = auth.session.establishment.id;
  after(() => pushEstablishmentUpdate(id));
  return json({ ok: true });
}
