import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getAllGames, getGamesForGenre, getGamesForPlatform, getPlatforms } from "@/lib/games/scanner";
import type { Game } from "@/lib/games";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const platform = request.nextUrl.searchParams.get("platform");
  const genreId = request.nextUrl.searchParams.get("genreId");

  let games: Game[];
  if (platform) {
    games = await getGamesForPlatform(platform);
  } else if (genreId) {
    games = await getGamesForGenre(genreId);
  } else {
    games = await getAllGames();
  }

  const platforms = await getPlatforms();

  return NextResponse.json({ games, platforms });
}
