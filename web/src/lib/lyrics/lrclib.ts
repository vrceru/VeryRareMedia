// Server-only module. LRCLIB (lrclib.net) is a free, keyless, open database of
// time-synced lyrics built specifically for self-hosted media apps like this
// one — unlike Genius, it actually carries per-line timestamps, which is what
// makes an Apple Music–style scrolling display possible. Genius (src/lib/lyrics/genius.ts)
// stays as the plain-text fallback for tracks LRCLIB doesn't have.

const LRCLIB_BASE = "https://lrclib.net/api";
const REQUEST_TIMEOUT_MS = 8000;

export interface SyncedLine {
  time: number; // seconds from track start
  text: string;
}

interface LrclibTrack {
  syncedLyrics: string | null;
  plainLyrics: string | null;
}

export interface LrclibResult {
  synced: SyncedLine[] | null;
  plain: string | null;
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
  return {
    synced: track.syncedLyrics ? parseLrc(track.syncedLyrics) : null,
    plain: track.plainLyrics,
  };
}

async function getExact(
  title: string,
  artistName: string,
  durationSeconds: number
): Promise<LrclibResult | null> {
  const params = new URLSearchParams({
    track_name: title,
    artist_name: artistName,
    duration: String(Math.round(durationSeconds)),
  });

  const response = await fetchWithTimeout(`${LRCLIB_BASE}/get?${params.toString()}`);
  if (!response.ok) return null;

  return toResult((await response.json()) as LrclibTrack);
}

async function search(title: string, artistName: string): Promise<LrclibResult | null> {
  const params = new URLSearchParams({ track_name: title, artist_name: artistName });
  const response = await fetchWithTimeout(`${LRCLIB_BASE}/search?${params.toString()}`);
  if (!response.ok) return null;

  const hits = (await response.json()) as LrclibTrack[];
  if (hits.length === 0) return null;

  return toResult(hits[0]);
}

export async function getLrclibLyrics(
  title: string,
  artistName: string,
  durationSeconds?: number
): Promise<LrclibResult | null> {
  if (durationSeconds) {
    const exact = await getExact(title, artistName, durationSeconds);
    if (exact && (exact.synced || exact.plain)) return exact;
  }

  return search(title, artistName);
}
