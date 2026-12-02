import { musicPageParams } from "@/lib/musicBrowse";
import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getMusicLibrary, getGenres } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const page = musicPageParams(request.nextUrl.searchParams, 20);

  try {
    const musicLibrary = await getMusicLibrary(
      session.jellyfinUserId,
      session.jellyfinAccessToken
    );

    if (!musicLibrary) {
      return NextResponse.json({ genres: [], totalCount: 0 });
    }

    const { items, totalCount } = await getGenres(session.jellyfinUserId, session.jellyfinAccessToken, musicLibrary.Id, page);

    return NextResponse.json({
      totalCount,
      genres: items.map((item) => ({ id: item.Id, name: item.Name })),
    });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/genres", error);
  }
}
