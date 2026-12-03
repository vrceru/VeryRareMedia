import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getItem, getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapArtist, mapAlbum, mapTrack } from "@/lib/jellyfin/musicMappers";
import { logServerError } from "@/lib/logger";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ artistId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { artistId } = await params;

  try {
    const item = await getItem(session.jellyfinUserId, session.jellyfinAccessToken, artistId);
    if (item.Type && item.Type !== "MusicArtist") {
      return NextResponse.json({ error: "Artist not found." }, { status: 404 });
    }
    const [{ items: albumItems }, tracks] = await Promise.all([
      getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
        artistIds: artistId,
        includeItemTypes: "MusicAlbum",
        sortBy: "ProductionYear",
        sortOrder: "Descending",
        limit: 100,
      }),
      getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
        artistIds: artistId,
        includeItemTypes: "Audio",
        sortBy: "SortName",
        limit: 12,
      }).catch((error: unknown) => {
        logServerError("Load artist tracks", error);
        return null;
      }),
    ]);

    return NextResponse.json({
      artist: mapArtist(item),
      albums: albumItems.map(mapAlbum),
      tracks: tracks?.items.map(mapTrack) ?? [],
      tracksUnavailable: tracks === null,
    });
  } catch (error) {
    return jellyfinErrorResponse(`GET /api/jellyfin/music/artist/${artistId}`, error);
  }
}
