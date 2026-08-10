import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getItem, getItems, getArtists } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapAlbum, mapArtist } from "@/lib/jellyfin/musicMappers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ genreId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { genreId } = await params;

  try {
    const [genreItem, albumsResult, artistsResult] = await Promise.all([
      getItem(session.jellyfinUserId, session.jellyfinAccessToken, genreId),
      getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
        includeItemTypes: "MusicAlbum",
        genreIds: genreId,
        limit: 40,
      }),
      getArtists(session.jellyfinUserId, session.jellyfinAccessToken, {
        genreIds: genreId,
        limit: 40,
      }),
    ]);

    return NextResponse.json({
      genre: { id: genreItem.Id, name: genreItem.Name },
      albums: albumsResult.items.map(mapAlbum),
      artists: artistsResult.items.map(mapArtist),
    });
  } catch (error) {
    return jellyfinErrorResponse(`GET /api/jellyfin/music/genre/${genreId}`, error);
  }
}
