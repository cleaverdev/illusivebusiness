import "server-only";
import http2 from "node:http2";
import { db } from "../db";
import { walletStatus } from "./config";

const HOST = process.env.APNS_HOST ?? "https://api.push.apple.com";

/**
 * Prévient les appareils qui ont enregistré ces cartes : Wallet vient ensuite chercher le pass
 * à jour sur le web service. Les erreurs sont journalisées, jamais bloquantes.
 */
export async function pushPassUpdates(membershipIds: string[]) {
  const status = walletStatus();
  if (status.state !== "ready" || membershipIds.length === 0) return;
  const { rows } = await db.query(
    `select distinct d.push_token
       from wallet_registrations r join wallet_devices d on d.device_library_id = r.device_library_id
      where r.membership_id = any($1)`,
    [membershipIds],
  );
  if (rows.length === 0) return;

  const { config } = status;
  const session = http2.connect(HOST, {
    cert: config.signerCert,
    key: config.signerKey,
    passphrase: config.signerKeyPassphrase,
  });
  session.on("error", (err) => logWallet(`APNs connexion : ${err.message}`));

  await Promise.all(
    rows.map(
      ({ push_token }) =>
        new Promise<void>((resolve) => {
          const req = session.request({
            ":method": "POST",
            ":path": `/3/device/${push_token}`,
            "apns-topic": config.passTypeId,
            "apns-push-type": "background",
            "content-type": "application/json",
          });
          req.setTimeout(10_000, () => req.close());
          req.on("response", async (headers) => {
            const code = Number(headers[":status"]);
            if (code === 410) {
              // Appareil désinscrit : on oublie le jeton.
              await db.query("delete from wallet_devices where push_token = $1", [push_token]);
            } else if (code !== 200) {
              await logWallet(`APNs ${code} pour un appareil`);
            }
          });
          req.on("close", () => resolve());
          req.on("error", () => resolve());
          req.end("{}");
        }),
    ),
  );
  session.close();
}

export async function pushProgramUpdate(programId: string) {
  const { rows } = await db.query("select id from memberships where program_id = $1", [programId]);
  await pushPassUpdates(rows.map((r) => r.id));
}

/** Toutes les cartes des clients d'un établissement (nom, adresse ou rappel de proximité modifiés). */
export async function pushEstablishmentUpdate(establishmentId: string) {
  const { rows } = await db.query(
    "select m.id from memberships m join programs p on p.id = m.program_id where p.establishment_id = $1",
    [establishmentId],
  );
  await pushPassUpdates(rows.map((r) => r.id));
}

export async function logWallet(message: string) {
  await db.query("insert into wallet_logs (message) values ($1)", [message.slice(0, 2000)]).catch(() => {});
}
