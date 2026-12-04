import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { cardBySerial } from "@/lib/membership";
import { appUrl } from "@/lib/request";
import { logWallet } from "@/lib/wallet/apns";
import { walletStatus } from "@/lib/wallet/config";
import { buildPass, WalletUnavailableError } from "@/lib/wallet/pass";

/**
 * Web service Apple Wallet (PassKit Web Service) :
 *   POST   /v1/devices/:device/registrations/:passType/:serial   enregistrer un appareil
 *   DELETE /v1/devices/:device/registrations/:passType/:serial   désinscrire
 *   GET    /v1/devices/:device/registrations/:passType           cartes modifiées
 *   GET    /v1/passes/:passType/:serial                          dernière version du pass
 *   POST   /v1/log                                               journaux de l'appareil
 */
type Ctx = { params: Promise<{ path: string[] }> };

const empty = (status: number) => new Response(null, { status });

function passTypeOk(passType: string) {
  const s = walletStatus();
  return s.state === "ready" && s.config.passTypeId === passType;
}

/** Vérifie l'en-tête « Authorization: ApplePass <token> » pour ce numéro de série. */
async function authorized(req: NextRequest, serial: string) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("ApplePass ") ? header.slice(10) : "";
  const card = await cardBySerial(serial);
  if (!card || !token) return null;
  const a = Buffer.from(token);
  const b = Buffer.from(card.passAuthToken);
  return a.length === b.length && timingSafeEqual(a, b) ? card : null;
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const { path } = await params;

  if (path[0] === "log") {
    const body = await req.json().catch(() => ({ logs: [] }));
    for (const line of (body.logs ?? []).slice(0, 20)) await logWallet(String(line));
    return empty(200);
  }

  // devices/:device/registrations/:passType/:serial
  if (path[0] === "devices" && path[2] === "registrations" && path.length === 5) {
    const [, device, , passType, serial] = path;
    if (!passTypeOk(passType)) return empty(404);
    const card = await authorized(req, serial);
    if (!card) return empty(401);
    const body = await req.json().catch(() => null);
    const pushToken = typeof body?.pushToken === "string" ? body.pushToken.slice(0, 200) : null;
    if (!pushToken || device.length > 100) return empty(400);

    await db.query(
      `insert into wallet_devices (device_library_id, push_token) values ($1, $2)
       on conflict (device_library_id) do update set push_token = excluded.push_token, updated_at = now()`,
      [device, pushToken],
    );
    const { rowCount } = await db.query(
      `insert into wallet_registrations (device_library_id, membership_id) values ($1, $2) on conflict do nothing`,
      [device, card.id],
    );
    return empty(rowCount ? 201 : 200);
  }
  return empty(404);
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { path } = await params;
  if (path[0] === "devices" && path[2] === "registrations" && path.length === 5) {
    const [, device, , passType, serial] = path;
    if (!passTypeOk(passType)) return empty(404);
    const card = await authorized(req, serial);
    if (!card) return empty(401);
    await db.query("delete from wallet_registrations where device_library_id = $1 and membership_id = $2", [device, card.id]);
    await db.query(
      "delete from wallet_devices d where d.device_library_id = $1 and not exists (select 1 from wallet_registrations r where r.device_library_id = d.device_library_id)",
      [device],
    );
    return empty(200);
  }
  return empty(404);
}

export async function GET(req: NextRequest, { params }: Ctx) {
  const { path } = await params;

  // devices/:device/registrations/:passType?passesUpdatedSince=tag
  if (path[0] === "devices" && path[2] === "registrations" && path.length === 4) {
    const [, device, , passType] = path;
    if (!passTypeOk(passType)) return empty(404);
    const since = Number(req.nextUrl.searchParams.get("passesUpdatedSince") ?? 0) || 0;
    const { rows } = await db.query(
      `select m.pass_serial, (extract(epoch from m.updated_at) * 1000)::bigint as tag
         from wallet_registrations r join memberships m on m.id = r.membership_id
        where r.device_library_id = $1 and (extract(epoch from m.updated_at) * 1000)::bigint > $2`,
      [device, since],
    );
    if (rows.length === 0) return empty(204);
    const lastUpdated = String(Math.max(...rows.map((r) => Number(r.tag))));
    return Response.json({ serialNumbers: rows.map((r) => r.pass_serial), lastUpdated });
  }

  // passes/:passType/:serial
  if (path[0] === "passes" && path.length === 3) {
    const [, passType, serial] = path;
    if (!passTypeOk(passType)) return empty(404);
    const card = await authorized(req, serial);
    if (!card) return empty(401);

    const modified = new Date(Math.floor(card.updatedAt.getTime() / 1000) * 1000);
    const since = req.headers.get("if-modified-since");
    if (since && new Date(since) >= modified) return empty(304);

    try {
      const buffer = await buildPass(card, `${await appUrl()}/api/wallet`);
      return new Response(new Uint8Array(buffer), {
        headers: {
          "content-type": "application/vnd.apple.pkpass",
          "last-modified": modified.toUTCString(),
          "cache-control": "no-store",
        },
      });
    } catch (error) {
      if (error instanceof WalletUnavailableError) return empty(503);
      throw error;
    }
  }
  return empty(404);
}
