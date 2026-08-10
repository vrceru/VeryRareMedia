// Server-only: fetches every season/episode for a series and shapes them into
// the client-safe MediaSeason type, sorted the way the UI expects. Shared
// between the series detail route and watch-page episode navigation.

import { getSeasons, getEpisodes } from "@/lib/jellyfin/client";
import { mapEpisode, type MediaSeason } from "@/lib/jellyfin/mappers";

export async function getSeriesSeasons(
  userId: string,
  accessToken: string,
  seriesId: string
): Promise<MediaSeason[]> {
  const seasonItems = await getSeasons(userId, accessToken, seriesId);

  return Promise.all(
    seasonItems
      .filter((season) => season.IndexNumber !== undefined)
      .sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0))
      .map(async (season) => {
        const episodeItems = await getEpisodes(userId, accessToken, seriesId, season.Id);

        return {
          number: season.IndexNumber ?? 0,
          episodes: episodeItems
            .sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0))
            .map(mapEpisode),
        };
      })
  );
}
