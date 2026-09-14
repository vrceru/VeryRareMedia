import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getGameById, hasCoverImage } from "@/lib/games/scanner";
import { getCoverArtUrl, CoverArtUnavailableError } from "@/lib/games/coverArt";
import { logServerError } from "@/lib/logger";

export const runtime = "nodejs";

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

// Matches the 8s every other outbound call in this app uses. Without it a
// hung CDN connection holds this request (and its socket) open indefinitely,
// and a grid of cards opens one of these per card.
const IMAGE_FETCH_TIMEOUT_MS = 8000;

export async function GET(_request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { gameId } = await params;
  const coverPath = await hasCoverImage(gameId);

  if (coverPath) {
    const contentType = CONTENT_TYPES[path.extname(coverPath).toLowerCase()] ?? "application/octet-stream";
    const webStream = Readable.toWeb(createReadStream(coverPath)) as unknown as ReadableStream<Uint8Array>;

    return new NextResponse(webStream, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
      },
    });
  }

  // No local cover — this is the only path flat-file games (no per-game
  // folder to put one in) can ever get art through. Falls through to a 404
  // for "not configured," "no match," or a failed fetch alike; the client's
  // useImageWithFallbacks already treats any non-2xx as "show the
  // gradient+initials placeholder," so none of these need distinct handling.
  const game = await getGameById(gameId);
  if (!game) return new NextResponse(null, { status: 404 });

  try {
    const externalUrl = await getCoverArtUrl(game.title);
    if (!externalUrl) return new NextResponse(null, { status: 404 });

    const imageResponse = await fetch(externalUrl, {
      signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS),
    });
    if (!imageResponse.ok || !imageResponse.body) return new NextResponse(null, { status: 404 });

    return new NextResponse(imageResponse.body, {
      status: 200,
      headers: {
        "Content-Type": imageResponse.headers.get("content-type") ?? "image/png",
        "Cache-Control": "private, max-age=86400",
      },
    });
  } catch (error) {
    if (!(error instanceof CoverArtUnavailableError)) {
      logServerError(`games cover art: ${gameId}`, error);
    }
    return new NextResponse(null, { status: 404 });
  }
}
