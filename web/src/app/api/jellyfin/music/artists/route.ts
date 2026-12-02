import { musicPageParams } from "@/lib/musicBrowse";
import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getMusicLibrary, getArtists } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapArtist } from "@/lib/jellyfin/musicMappers";

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const page = musicPageParams(request.nextUrl.searchParams, 40);

  try {
    const musicLibrary = await getMusicLibrary(
      session.jellyfinUserId,
      session.jellyfinAccessToken
    );

    if (!musicLibrary) {
      return NextResponse.json({ artists: [], totalCount: 0 });
    }

    const { items, totalCount } = await getArtists(session.jellyfinUserId, session.jellyfinAccessToken, {
      parentId: musicLibrary.Id,
      genreIds: request.nextUrl.searchParams.get("genreId") ?? undefined,
      ...page,
    });

    return NextResponse.json({ totalCount, artists: items.map(mapArtist) });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/artists", error);
  }
}
