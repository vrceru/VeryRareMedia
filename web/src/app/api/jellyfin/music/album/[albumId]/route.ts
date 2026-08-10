import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getItem, getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapAlbum, mapTrack } from "@/lib/jellyfin/musicMappers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ albumId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { albumId } = await params;

  try {
    const item = await getItem(session.jellyfinUserId, session.jellyfinAccessToken, albumId);
    const { items: trackItems } = await getItems(
      session.jellyfinUserId,
      session.jellyfinAccessToken,
      {
        parentId: albumId,
        includeItemTypes: "Audio",
        sortBy: "IndexNumber",
        limit: 200,
      }
    );

    // "More like this" — other albums sharing the primary genre. No genre on
    // this album just means nothing to honestly suggest, not an error.
    const primaryGenreId = item.GenreItems?.[0]?.Id;
    const similarAlbums = primaryGenreId
      ? (
          await getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
            includeItemTypes: "MusicAlbum",
            genreIds: primaryGenreId,
            limit: 13,
          })
        ).items.filter((album) => album.Id !== albumId).slice(0, 12)
      : [];

    return NextResponse.json({
      album: mapAlbum(item),
      tracks: trackItems.map(mapTrack),
      similarAlbums: similarAlbums.map(mapAlbum),
    });
  } catch (error) {
    return jellyfinErrorResponse(`GET /api/jellyfin/music/album/${albumId}`, error);
  }
}
