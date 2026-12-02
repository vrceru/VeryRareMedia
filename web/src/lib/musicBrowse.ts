export const MUSIC_BROWSE_TYPES = ["albums", "artists", "genres", "playlists"] as const;
export type MusicBrowseType = typeof MUSIC_BROWSE_TYPES[number];

export function distinctArtistNames<T extends { name: string }>(artists: readonly T[]): T[] {
  const seenNames = new Set<string>();

  return artists.filter(({ name }) => {
    const key = name.trim().replace(/\s+/gu, " ").toLowerCase();
    if (!key || seenNames.has(key)) return false;
    seenNames.add(key);
    return true;
  });
}

export function isMusicBrowseType(value: string): value is MusicBrowseType {
  return MUSIC_BROWSE_TYPES.some((type) => type === value);
}

export function musicPageParams(params: URLSearchParams, defaultLimit: number) {
  const limit = Number(params.get("limit"));
  const start = Number(params.get("startIndex"));
  return {
    limit: Number.isSafeInteger(limit) && limit > 0 ? Math.min(limit, 500) : defaultLimit,
    startIndex: Number.isSafeInteger(start) && start >= 0 ? start : 0,
    searchTerm: params.get("query")?.trim() || undefined,
    sortOrder: params.get("order") === "desc" ? "Descending" as const : "Ascending" as const,
  };
}

export function decadeYears(decade: string | null) {
  if (!decade || !/^\d{3}0s$/.test(decade)) return undefined;
  const start = Number(decade.slice(0, 4));
  return Array.from({ length: 10 }, (_, i) => start + i).join(",");
}
