import { appSession, fail, unauthorized } from "@/lib/app-api/http";
import { audit } from "@/lib/audit";
import { cardForCustomer } from "@/lib/membership";
import { appUrl } from "@/lib/request";
import { buildPass, WalletUnavailableError } from "@/lib/wallet/pass";

/** Pass Apple Wallet signé, ajouté par l'app avec la fenêtre système d'Apple. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await appSession(req);
  if (!session) return unauthorized();
  const card = await cardForCustomer(session.customerId, (await params).id);
  if (!card || card.revokedAt || card.programStatus !== "published") return fail("Carte introuvable.", 404);
  if (!card.appleWallet) return fail("Apple Wallet n'est pas disponible pour ce commerce.", 403);
  try {
    const buffer = await buildPass(card, `${await appUrl()}/api/wallet`);
    await audit({ userId: session.user.id, establishmentId: card.establishment.id, action: "wallet.download", details: { membershipId: card.id, via: "app" } });
    return new Response(new Uint8Array(buffer), {
      headers: { "content-type": "application/vnd.apple.pkpass", "cache-control": "no-store" },
    });
  } catch (error) {
    if (error instanceof WalletUnavailableError) return fail(error.message, 503);
    throw error;
  }
}
