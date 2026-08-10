import type { JellyfinItem, JellyfinLibraryView } from "@/lib/jellyfin/client";

export interface MediaItem {
  id: string;
  title: string;
  type: string;
  year?: number;
  overview?: string;
  genres: string[];
  cast: string[];
  studio?: string;
  tags: string[];
  /** Community score, 0-100. */
  rating?: number;
  /** Rotten Tomatoes critic score, 0-100. */
  criticRating?: number;
  /** MPAA / TV content rating, e.g. "PG-13". */
  officialRating?: string;
  runtime?: string;
  seriesId?: string;
  seriesName?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  /** Series only — how many seasons and episodes it contains. */
  seasonCount?: number;
  episodeCount?: number;
  /** 0-100 through the item; only set once playback has actually started. */
  progressPercent?: number;
  isFavorite: boolean;
}

export interface MediaEpisode {
  id: string;
  number: number;
  title: string;
  overview?: string;
  runtime?: string;
  played: boolean;
}

export interface MediaSeason {
  number: number;
  episodes: MediaEpisode[];
}

// A Series has no media file of its own — Jellyfin's PlaybackInfo endpoint
// throws if asked to play one directly. "Play"/"Watch Together" on a series
// need a real episode id instead: the first one not yet fully watched, or
// the very first episode if the whole series has already been seen.
export function resolveDefaultEpisodeId(seasons: MediaSeason[]): string | undefined {
  for (const season of seasons) {
    const unplayed = season.episodes.find((episode) => !episode.played);
    if (unplayed) return unplayed.id;
  }
  return seasons[0]?.episodes[0]?.id;
}

// Flattens every season's episodes into one globally-ordered list (seasons
// are already sorted by number, episodes within them by number) so "next
// episode" can cross a season boundary without special-casing it.
export function findAdjacentEpisodeIds(
  seasons: MediaSeason[],
  currentEpisodeId: string
): { previousEpisodeId: string | null; nextEpisodeId: string | null } {
  const flat = seasons.flatMap((season) => season.episodes);
  const index = flat.findIndex((episode) => episode.id === currentEpisodeId);

  if (index === -1) return { previousEpisodeId: null, nextEpisodeId: null };

  return {
    previousEpisodeId: flat[index - 1]?.id ?? null,
    nextEpisodeId: flat[index + 1]?.id ?? null,
  };
}

const BROWSABLE_COLLECTION_TYPES = new Set(["movies", "tvshows"]);

export function isBrowsableLibrary(view: JellyfinLibraryView): boolean {
  return !view.CollectionType || BROWSABLE_COLLECTION_TYPES.has(view.CollectionType);
}

// Without this a recursive query on a TV library returns every season and
// episode alongside the series.
const PRIMARY_ITEM_TYPE: Record<string, string> = {
  movies: "Movie",
  tvshows: "Series",
};

export function primaryItemTypeFor(view: JellyfinLibraryView): string | undefined {
  return view.CollectionType ? PRIMARY_ITEM_TYPE[view.CollectionType] : undefined;
}

function formatRuntime(ticks?: number): string | undefined {
  if (!ticks) return undefined;

  const totalMinutes = Math.round(ticks / 600_000_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

// Jellyfin reports 0% for anything untouched, and briefly for a stream that has
// only just begun. Neither is worth drawing a progress bar for.
function resumeProgress(item: JellyfinItem): number | undefined {
  const percentage = item.UserData?.PlayedPercentage;
  if (percentage === undefined || percentage <= 0) return undefined;
  return Math.min(100, Math.round(percentage));
}

export function mapItem(item: JellyfinItem): MediaItem {
  return {
    id: item.Id,
    title: item.Name,
    type: item.Type,
    year: item.ProductionYear,
    overview: item.Overview,
    genres: item.Genres ?? [],
    cast: (item.People ?? [])
      .filter((person) => person.Type === "Actor")
      .slice(0, 12)
      .map((person) => person.Name),
    studio: item.Studios?.[0]?.Name,
    tags: item.Tags ?? [],
    rating: item.CommunityRating !== undefined ? Math.round(item.CommunityRating * 10) : undefined,
    // CriticRating is already 0-100, unlike CommunityRating's 0-10.
    criticRating: item.CriticRating !== undefined ? Math.round(item.CriticRating) : undefined,
    officialRating: item.OfficialRating,
    runtime: formatRuntime(item.RunTimeTicks),
    seriesId: item.SeriesId,
    seriesName: item.SeriesName,
    seasonNumber: item.ParentIndexNumber,
    episodeNumber: item.IndexNumber,
    seasonCount: item.Type === "Series" ? item.ChildCount : undefined,
    episodeCount: item.Type === "Series" ? item.RecursiveItemCount : undefined,
    progressPercent: resumeProgress(item),
    isFavorite: item.UserData?.IsFavorite ?? false,
  };
}

export function mapEpisode(item: JellyfinItem): MediaEpisode {
  return {
    id: item.Id,
    number: item.IndexNumber ?? 0,
    title: item.Name,
    overview: item.Overview,
    runtime: formatRuntime(item.RunTimeTicks),
    played: item.UserData?.Played ?? false,
  };
}
