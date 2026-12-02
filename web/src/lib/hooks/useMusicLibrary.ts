"use client";

import { useMusicResource } from "@/lib/hooks/useMusicResource";
import type { RealAlbum, RealArtist, RealTrack } from "@/lib/jellyfin/musicMappers";
import type { RealPlaylist } from "@/lib/jellyfin/musicMappers";

interface CatalogPage {
  albums?: RealAlbum[];
  artists?: RealArtist[];
  playlists?: RealPlaylist[];
  genres?: { id: string; name: string }[];
  tracks?: RealTrack[];
  totalCount?: number;
}

const SOURCES: Record<string, string> = {
  albums: "albums?sort=alpha",
  years: "albums?sort=alpha",
  recent: "albums?sort=added&limit=100",
  artists: "artists",
  following: "favorites/artists",
  favorites: "favorites/albums",
  liked: "favorites/tracks",
  genres: "genres",
  playlists: "playlists?sort=alpha",
};

async function readCatalog(first: Response, url: string, signal: AbortSignal): Promise<CatalogPage> {
  const page: CatalogPage = await first.json();
  const key = (["albums", "artists", "genres", "playlists"] as const).find((key) => page[key]);
  if (!key || page.totalCount === undefined || url.includes("sort=added")) return page;

  const next = new URL(url, window.location.origin);
  let count = page[key]?.length ?? 0;
  while (count > 0 && count < page.totalCount) {
    next.searchParams.set("startIndex", String(count));
    const res = await fetch(next, { signal });
    if (!res.ok) throw new Error("Could not load the rest of the library");
    const chunk: CatalogPage = await res.json();
    const length = chunk[key]?.length ?? 0;
    if (length === 0) break;
    if (page.albums && chunk.albums) page.albums.push(...chunk.albums);
    if (page.artists && chunk.artists) page.artists.push(...chunk.artists);
    if (page.genres && chunk.genres) page.genres.push(...chunk.genres);
    if (page.playlists && chunk.playlists) page.playlists.push(...chunk.playlists);
    count += length;
  }
  return page;
}

export function useMusicLibrary(mode: string, genreId: string | null, showGenreFilter: boolean, revision = 0) {
  const [path, search] = SOURCES[mode].split("?");
  const params = new URLSearchParams(search);
  if (!params.has("limit")) params.set("limit", "300");
  if (showGenreFilter && genreId) params.set("genreId", genreId);

  if (revision) params.set("revision", String(revision));
  const result = useMusicResource<CatalogPage>(`/api/jellyfin/music/${path}?${params}`, readCatalog);
  const options = useMusicResource<CatalogPage>(showGenreFilter ? "/api/jellyfin/music/genres?limit=300" : null, readCatalog);
  const data = result.status === "ready" ? result.data : undefined;
  return {
    status: result.status,
    albums: data?.albums ?? [],
    artists: data?.artists ?? [],
    playlists: data?.playlists ?? [],
    tracks: data?.tracks ?? [],
    genres: data?.genres ?? (options.status === "ready" ? options.data.genres : undefined) ?? [],
  };
}
