import { cleanTitle } from "./cleanTitle";
import { readWordSyncedLyrics } from "./lyricsfile";
import type { SyncedLine } from "@/lib/lyrics/estimateSync";

const LRCLIB_BASE = "https://lrclib.net/api";
const REQUEST_TIMEOUT_MS = 8000;

interface LrclibTrack {
  trackName: string;
  artistName: string;
  duration: number;
  syncedLyrics: string | null;
  plainLyrics: string | null;
  instrumental?: boolean;
  hasWordSync?: boolean;
  lyricsfile?: string | null;
}

export interface LrclibResult {
  synced: SyncedLine[] | null;
  plain: string | null;
  instrumental?: true;
}

async function fetchWithTimeout(url: string): Promise<Response> {
  return fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

const LRC_TIMESTAMP = /\[(\d{2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

function parseLrc(lrc: string): SyncedLine[] {
  const lines: SyncedLine[] = [];

  for (const rawLine of lrc.split("\n")) {
    const timestamps = [...rawLine.matchAll(LRC_TIMESTAMP)];
    if (timestamps.length === 0) continue;

    const text = rawLine.replace(LRC_TIMESTAMP, "").trim();

    for (const match of timestamps) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
      lines.push({ time: minutes * 60 + seconds + fraction, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

function toResult(track: LrclibTrack): LrclibResult {
  const wordSynced = track.hasWordSync && typeof track.lyricsfile === "string"
    ? readWordSyncedLyrics(track.lyricsfile)
    : null;
  const synced = wordSynced ?? (track.syncedLyrics ? parseLrc(track.syncedLyrics) : []);
  return {
    synced: synced.some((line) => line.text) ? synced : null,
    plain: track.plainLyrics?.trim() || null,
  };
}

async function getExact(
  title: string,
  artistName: string,
  durationSeconds: number, album?: string
): Promise<LrclibResult | null> {
  const params = new URLSearchParams({
    track_name: title,
    artist_name: artistName,
    duration: String(Math.round(durationSeconds)),
  });

  if (album) params.set("album_name", album);
  const response = await fetchWithTimeout(`${LRCLIB_BASE}/get?${params.toString()}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("LRCLIB returned HTTP " + response.status);

  const track = (await response.json()) as LrclibTrack;
  const result = toResult(track);
  if (isInstrumentalRecording(track, title, artistName, durationSeconds) && !result.synced && !result.plain) {
    return { ...result, instrumental: true };
  }
  return result;
}

function normalize(value: string): string {
  return value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    .replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function leadArtist(name: string) {
  return name.split(/\s+(?:feat(?:uring)?\.?|ft\.?)\s+|\s*;\s*/iu)[0].trim();
}

function isInstrumentalRecording(track: LrclibTrack, title: string, artist: string, duration: number): boolean {
  return track.instrumental === true && !!artist &&
    normalize(track.trackName) === normalize(title) &&
    normalize(track.artistName) === normalize(artist) &&
    Math.abs(track.duration - duration) <= 2;
}

async function search(title: string, artistName: string, duration?: number, broad = false): Promise<LrclibResult | null> {
  const params = broad
    ? new URLSearchParams({ q: [title, leadArtist(artistName)].filter(Boolean).join(" ") })
    : new URLSearchParams({ track_name: title, artist_name: artistName });
  const response = await fetchWithTimeout(`${LRCLIB_BASE}/search?${params.toString()}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("LRCLIB returned HTTP " + response.status);

  const hits = (await response.json()) as LrclibTrack[];
  const normalizedTitle = normalize(title);
  const normalizedArtist = normalize(artistName);
  const matches = hits.filter((track) =>
    normalize(cleanTitle(track.trackName)) === normalizedTitle &&
    (!normalizedArtist || normalize(leadArtist(track.artistName)) === normalize(leadArtist(artistName)))
  );
  const recordings = matches.filter((track) =>
    duration === undefined || Math.abs(track.duration - duration) <= 3
  ).map(toResult);
  const timed = recordings.find((match) => match.synced?.some((line) => line.words)) ??
    recordings.find((match) => match.synced);
  if (timed) return timed;
  // Another release can supply the words, but its timestamps may drift.
  const plain = recordings.find((match) => match.plain)?.plain ??
    matches.find((track) => track.plainLyrics?.trim())?.plainLyrics?.trim();
  if (plain) return { plain, synced: null };
  return duration !== undefined && matches.some((track) => isInstrumentalRecording(track, title, artistName, duration))
    ? { plain: null, synced: null, instrumental: true }
    : null;
}

export async function getLrclibLyrics(
  title: string,
  artistName: string,
  durationSeconds?: number, album?: string
): Promise<LrclibResult | null> {
  const exact = durationSeconds
    ? await getExact(title, artistName, durationSeconds, album)
    : null;
  if (exact?.synced || exact?.instrumental) return exact;

  if (exact?.plain) return await search(title, artistName, durationSeconds).catch(() => null) ?? exact;
  return await search(title, artistName, durationSeconds) ??
    await search(title, artistName, durationSeconds, true);
}
