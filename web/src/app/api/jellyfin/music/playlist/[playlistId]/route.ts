import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getItem, getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapTrack } from "@/lib/jellyfin/musicMappers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ playlistId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { playlistId } = await params;

  try {
    const [playlistItem, { items: trackItems }] = await Promise.all([
      getItem(session.jellyfinUserId, session.jellyfinAccessToken, playlistId),
      getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
        parentId: playlistId,
        includeItemTypes: "Audio",
        sortBy: "SortName",
        sortOrder: "Ascending",
        limit: 200,
      }),
    ]);

    return NextResponse.json({
      playlist: { id: playlistItem.Id, title: playlistItem.Name },
      tracks: trackItems.map(mapTrack),
    });
  } catch (error) {
    return jellyfinErrorResponse(`GET /api/jellyfin/music/playlist/${playlistId}`, error);
  }
}
