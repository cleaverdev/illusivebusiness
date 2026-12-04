import { getMedia } from "@/lib/media";

/** Images des cartes (logo, bannière). Contenu public par nature : il figure sur les cartes des clients. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const media = await getMedia(id);
  if (!media) return new Response(null, { status: 404 });
  const hi = new URL(req.url).searchParams.get("x") !== "1";
  return new Response(new Uint8Array(hi ? media.png_2x : media.png), {
    headers: { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" },
  });
}
