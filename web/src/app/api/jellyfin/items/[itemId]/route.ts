import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getItem, getSeasons, getEpisodes } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapItem, mapEpisode, resolveDefaultEpisodeId, type MediaSeason } from "@/lib/jellyfin/mappers";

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
      const seasonItems = await getSeasons(session.jellyfinUserId, session.jellyfinAccessToken, itemId);

      seasons = await Promise.all(
        seasonItems
          .filter((season) => season.IndexNumber !== undefined)
          .sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0))
          .map(async (season) => {
            const episodeItems = await getEpisodes(
              session.jellyfinUserId,
              session.jellyfinAccessToken,
              itemId,
              season.Id
            );

            return {
              number: season.IndexNumber ?? 0,
              episodes: episodeItems
                .sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0))
                .map(mapEpisode),
            };
          })
      );
    }

    const defaultEpisodeId = seasons ? resolveDefaultEpisodeId(seasons) : undefined;

    return NextResponse.json({ item: mapped, seasons, defaultEpisodeId });
  } catch (error) {
    return jellyfinErrorResponse(`GET /api/jellyfin/items/${itemId}`, error);
  }
}
