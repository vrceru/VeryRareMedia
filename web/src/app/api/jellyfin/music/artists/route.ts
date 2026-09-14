import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getMusicLibrary, getArtists } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapArtist } from "@/lib/jellyfin/musicMappers";

const MAX_LIMIT = 500;

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const limitParam = Number(request.nextUrl.searchParams.get("limit"));
  // Capped, not just floored: an uncapped limit is passed straight through to
  // Jellyfin, so `?limit=9999999` would have both servers build and map a
  // response that size on request.
  const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(Math.floor(limitParam), MAX_LIMIT) : 40;

  try {
    const musicLibrary = await getMusicLibrary(
      session.jellyfinUserId,
      session.jellyfinAccessToken
    );

    if (!musicLibrary) {
      return NextResponse.json({ artists: [] });
    }

    const { items } = await getArtists(session.jellyfinUserId, session.jellyfinAccessToken, {
      parentId: musicLibrary.Id,
      genreIds: request.nextUrl.searchParams.get("genreId") ?? undefined,
      limit,
    });

    return NextResponse.json({ artists: items.map(mapArtist) });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/artists", error);
  }
}
