import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getItem } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapItem, resolveDefaultEpisodeId, type MediaSeason } from "@/lib/jellyfin/mappers";
import { getSeriesSeasons } from "@/lib/jellyfin/seasons";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ itemId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { itemId } = await params;

  try {
    const item = await getItem(session.jellyfinUserId, session.jellyfinAccessToken, itemId);
    const mapped = mapItem(item);

    let seasons: MediaSeason[] | undefined;

    if (item.Type === "Series") {
      seasons = await getSeriesSeasons(session.jellyfinUserId, session.jellyfinAccessToken, itemId);
    }

    const defaultEpisodeId = seasons ? resolveDefaultEpisodeId(seasons) : undefined;

    return NextResponse.json({ item: mapped, seasons, defaultEpisodeId });
  } catch (error) {
    return jellyfinErrorResponse(`GET /api/jellyfin/items/${itemId}`, error);
  }
}
