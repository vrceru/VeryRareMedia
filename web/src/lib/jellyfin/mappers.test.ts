import { describe, expect, it } from "vitest";
import { isBrowsableLibrary, primaryItemTypeFor, resolveDefaultEpisodeId } from "@/lib/jellyfin/mappers";
import type { MediaSeason } from "@/lib/jellyfin/mappers";
import type { JellyfinLibraryView } from "@/lib/jellyfin/client";

function episode(id: string, played: boolean) {
  return { id, number: 1, title: id, played };
}

describe("resolveDefaultEpisodeId", () => {
  it("returns the first unplayed episode across seasons", () => {
    const seasons: MediaSeason[] = [
      { number: 1, episodes: [episode("s1e1", true), episode("s1e2", true)] },
      { number: 2, episodes: [episode("s2e1", false), episode("s2e2", false)] },
    ];

    expect(resolveDefaultEpisodeId(seasons)).toBe("s2e1");
  });

  it("falls back to the very first episode once everything has been played", () => {
    const seasons: MediaSeason[] = [
      { number: 1, episodes: [episode("s1e1", true), episode("s1e2", true)] },
    ];

    expect(resolveDefaultEpisodeId(seasons)).toBe("s1e1");
  });

  it("returns undefined for a series with no episodes at all", () => {
    expect(resolveDefaultEpisodeId([])).toBeUndefined();
    expect(resolveDefaultEpisodeId([{ number: 1, episodes: [] }])).toBeUndefined();
  });
});

describe("isBrowsableLibrary", () => {
  it("treats movies and tvshows libraries as browsable", () => {
    expect(isBrowsableLibrary({ Id: "1", Name: "Movies", CollectionType: "movies" } as JellyfinLibraryView)).toBe(true);
    expect(isBrowsableLibrary({ Id: "2", Name: "Shows", CollectionType: "tvshows" } as JellyfinLibraryView)).toBe(true);
  });

  it("treats an untyped library as browsable but excludes other known types", () => {
    expect(isBrowsableLibrary({ Id: "3", Name: "Mixed" } as JellyfinLibraryView)).toBe(true);
    expect(isBrowsableLibrary({ Id: "4", Name: "Music", CollectionType: "music" } as JellyfinLibraryView)).toBe(false);
  });
});

describe("primaryItemTypeFor", () => {
  it("maps known collection types to their primary item type", () => {
    expect(primaryItemTypeFor({ Id: "1", Name: "Movies", CollectionType: "movies" } as JellyfinLibraryView)).toBe("Movie");
    expect(primaryItemTypeFor({ Id: "2", Name: "Shows", CollectionType: "tvshows" } as JellyfinLibraryView)).toBe("Series");
  });

  it("returns undefined when there's no collection type or no mapping for it", () => {
    expect(primaryItemTypeFor({ Id: "3", Name: "Mixed" } as JellyfinLibraryView)).toBeUndefined();
    expect(primaryItemTypeFor({ Id: "4", Name: "Music", CollectionType: "music" } as JellyfinLibraryView)).toBeUndefined();
  });
});
