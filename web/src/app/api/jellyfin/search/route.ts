import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapItem } from "@/lib/jellyfin/mappers";
import { mapAlbum, mapArtist } from "@/lib/jellyfin/musicMappers";

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const term = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (term.length === 0) {
    return NextResponse.json({ items: [], albums: [], artists: [] });
  }

  try {
    const [movieAndSeries, albums, artists] = await Promise.all([
      getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
        searchTerm: term,
        includeItemTypes: "Movie,Series",
        limit: 6,
      }),
      getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
        searchTerm: term,
        includeItemTypes: "MusicAlbum",
        limit: 4,
      }),
      getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
        searchTerm: term,
        includeItemTypes: "MusicArtist",
        limit: 4,
      }),
    ]);

    return NextResponse.json({
      items: movieAndSeries.items.map(mapItem),
      albums: albums.items.map(mapAlbum),
      artists: artists.items.map(mapArtist),
    });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/search", error);
  }
}
