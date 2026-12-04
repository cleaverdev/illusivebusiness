import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cardForCustomer } from "@/lib/membership";
import { appUrl } from "@/lib/request";
import { buildPass, WalletUnavailableError } from "@/lib/wallet/pass";

/** Téléchargement du .pkpass par son titulaire, depuis l'espace client. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Connexion requise", { status: 401 });
  const { rows } = await db.query("select id from customers where user_id = $1", [user.id]);
  if (!rows[0]) return new Response("Carte introuvable", { status: 404 });

  const { id } = await params;
  const card = await cardForCustomer(rows[0].id, id);
  if (!card || card.revokedAt || card.programStatus !== "published") return new Response("Carte introuvable", { status: 404 });
  if (!card.appleWallet) return new Response("Apple Wallet n'est pas disponible pour ce commerce.", { status: 403 });

  try {
    const buffer = await buildPass(card, `${await appUrl()}/api/wallet`);
    await audit({ userId: user.id, establishmentId: card.establishment.id, action: "wallet.download", details: { membershipId: card.id } });
    return new Response(new Uint8Array(buffer), {
      headers: {
        "content-type": "application/vnd.apple.pkpass",
        "content-disposition": `attachment; filename="illusive-${card.passSerial.slice(0, 8)}.pkpass"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof WalletUnavailableError) return new Response(error.message, { status: 503 });
    throw error;
  }
}
