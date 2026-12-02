import type { JellyfinItem } from "@/lib/jellyfin/client";

export interface RealPlaylist {
  id: string;
  title: string;
  trackCount?: number;
}

export interface RealAlbum {
  id: string;
  title: string;
  artistName?: string;
  year?: number;
  genres: string[];
}

export interface RealTrack {
  id: string;
  title: string;
  trackNumber: number;
  duration?: string;
  durationSeconds?: number;
  artistName?: string;
  albumId?: string;
  albumTitle?: string;
  isFavorite: boolean;
}

export interface RealArtist {
  id: string;
  name: string;
  overview?: string;
  genres: string[];
}

function formatDuration(ticks?: number): string | undefined {
  if (!ticks) return undefined;
  const totalSeconds = Math.round(ticks / 10_000_000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function mapAlbum(item: JellyfinItem): RealAlbum {
  return {
    id: item.Id,
    title: item.Name,
    artistName: item.AlbumArtist,
    year: item.ProductionYear,
    genres: item.Genres ?? [],
  };
}

export function mapTrack(item: JellyfinItem): RealTrack {
  return {
    id: item.Id,
    title: item.Name,
    trackNumber: item.IndexNumber ?? 0,
    duration: formatDuration(item.RunTimeTicks),
    durationSeconds: item.RunTimeTicks ? Math.round(item.RunTimeTicks / 10_000_000) : undefined,
    artistName: item.Artists?.find(name => name.trim()) ?? item.AlbumArtist,
    albumId: item.AlbumId,
    albumTitle: item.Album,
    isFavorite: item.UserData?.IsFavorite ?? false,
  };
}

/** A track the user started and did not finish — backs the Continue Listening row. */
export interface ResumeTrack {
  id: string;
  title: string;
  artistName?: string;
  albumName?: string;
  /** The item whose artwork represents this track — the album, when there is one. */
  artworkItemId: string;
  progressPercent: number;
}

export function mapResumeTrack(item: JellyfinItem): ResumeTrack {
  return {
    id: item.Id,
    title: item.Name,
    artistName: item.Artists?.find(name => name.trim()) ?? item.AlbumArtist,
    albumName: item.Album,
    artworkItemId: item.AlbumId ?? item.Id,
    progressPercent: Math.min(100, Math.round(item.UserData?.PlayedPercentage ?? 0)),
  };
}

export function mapArtist(item: JellyfinItem): RealArtist {
  return {
    id: item.Id,
    name: item.Name,
    overview: item.Overview,
    genres: item.Genres ?? [],
  };
}
