import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getGameById, getSimilarGames } from "@/lib/games/scanner";
import { getIgdbGameData, IgdbUnavailableError } from "@/lib/games/igdb";
import { isWishlisted } from "@/lib/games/wishlist";
import { logServerError } from "@/lib/logger";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { gameId } = await params;
  const game = await getGameById(gameId);
  if (!game) return new NextResponse(null, { status: 404 });

  const [similarGames, igdb, wishlisted] = await Promise.all([
    getSimilarGames(game),
    getIgdbGameData(game.title, game.platform).catch((error) => {
      if (!(error instanceof IgdbUnavailableError)) logServerError(`igdb: ${gameId}`, error);
      return null;
    }),
    isWishlisted(session.jellyfinUserId, gameId),
  ]);

  return NextResponse.json({ game, similarGames, igdb, wishlisted });
}
