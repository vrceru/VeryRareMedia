import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getItem, getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapArtist, mapAlbum } from "@/lib/jellyfin/musicMappers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ artistId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { artistId } = await params;

  try {
    const item = await getItem(session.jellyfinUserId, session.jellyfinAccessToken, artistId);
    const { items: albumItems } = await getItems(
      session.jellyfinUserId,
      session.jellyfinAccessToken,
      {
        artistIds: artistId,
        includeItemTypes: "MusicAlbum",
        sortBy: "ProductionYear",
        sortOrder: "Descending",
        limit: 100,
      }
    );

    return NextResponse.json({
      artist: mapArtist(item),
      albums: albumItems.map(mapAlbum),
    });
  } catch (error) {
    return jellyfinErrorResponse(`GET /api/jellyfin/music/artist/${artistId}`, error);
  }
}
