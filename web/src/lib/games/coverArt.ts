// Server-only. Looks up box art for a game via SteamGridDB when no local
// cover.jpg/cover.png exists (the flat-file layout has no per-game folder
// to put one in at all). Mirrors src/lib/lyrics/genius.ts's shape: a
// dedicated error class signals "not configured" distinctly from "no match
// found" (which returns null).
//
// Endpoints confirmed against SteamGridDB's own official Node client
// source, not guessed: base https://www.steamgriddb.com/api/v2,
// Authorization: Bearer <key>, GET /search/autocomplete/{title} and
// GET /grids/game/{id}, both wrapped as { success, data }.

const STEAMGRIDDB_API_BASE = "https://www.steamgriddb.com/api/v2";
const REQUEST_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export class CoverArtUnavailableError extends Error {}

interface SGDBSearchResult {
  id: number;
  name: string;
}

interface SGDBSearchResponse {
  success: boolean;
  data: SGDBSearchResult[];
}

interface SGDBGrid {
  url: string;
  score: number;
}

interface SGDBGridsResponse {
  success: boolean;
  data: SGDBGrid[];
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

// SteamGridDB's search is fuzzy and can surface an unrelated game above the
// actual match — prefer a hit whose normalized name lines up with what was
// asked for, falling back to the top hit if nothing does.
async function findGameId(title: string, apiKey: string): Promise<number | null> {
  const response = await fetchWithTimeout(
    `${STEAMGRIDDB_API_BASE}/search/autocomplete/${encodeURIComponent(title)}`,
    { headers: { Authorization: `Bearer ${apiKey}` } }
  );
  if (!response.ok) return null;

  const data = (await response.json()) as SGDBSearchResponse;
  if (!data.success || data.data.length === 0) return null;

  const normalizedTitle = normalize(title);
  const bestMatch = data.data.find((hit) => {
    const hitName = normalize(hit.name);
    return hitName === normalizedTitle || hitName.includes(normalizedTitle) || normalizedTitle.includes(hitName);
  });

  return (bestMatch ?? data.data[0]).id;
}

async function queryGrids(gameId: number, apiKey: string, query: string): Promise<string | null> {
  const response = await fetchWithTimeout(`${STEAMGRIDDB_API_BASE}/grids/game/${gameId}${query}`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!response.ok) return null;

  const data = (await response.json()) as SGDBGridsResponse;
  if (!data.success || data.data.length === 0) return null;

  return [...data.data].sort((a, b) => b.score - a.score)[0].url;
}

// Prefer portrait box art (closest match to this app's aspect-[3/4] game
// cards) over Steam's default landscape grids; fall back to whatever's
// available if a game only has landscape art.
async function findGridUrl(gameId: number, apiKey: string): Promise<string | null> {
  return (await queryGrids(gameId, apiKey, "?dimensions=600x900")) ?? (await queryGrids(gameId, apiKey, ""));
}

// Pinned to globalThis for the same reason as every other in-memory store in
// this app (see src/lib/auth/session.ts) — Turbopack can load this module as
// separate instances across Route Handlers.
const globalForCoverArt = globalThis as unknown as {
  __vrmCoverArtCache?: Map<string, { at: number; url: string | null }>;
  __vrmCoverArtInFlight?: Map<string, Promise<string | null>>;
};

const cache = globalForCoverArt.__vrmCoverArtCache ?? new Map<string, { at: number; url: string | null }>();
globalForCoverArt.__vrmCoverArtCache = cache;

const inFlight = globalForCoverArt.__vrmCoverArtInFlight ?? new Map<string, Promise<string | null>>();
globalForCoverArt.__vrmCoverArtInFlight = inFlight;

// Only the resolved URL is cached, never the image bytes — the actual bytes
// are streamed fresh from SteamGridDB's CDN on every request by the image
// route (cheap; not rate-limited in any way that matters here). This cache
// exists purely to protect the search+grids API calls, which are what a
// grid page rendering many cards in parallel would otherwise hammer.
export async function getCoverArtUrl(title: string): Promise<string | null> {
  const apiKey = process.env.STEAMGRIDDB_API_KEY;
  if (!apiKey) {
    throw new CoverArtUnavailableError("STEAMGRIDDB_API_KEY is not configured");
  }

  const cacheKey = title.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.url;
  }

  const existingLookup = inFlight.get(cacheKey);
  if (existingLookup) return existingLookup;

  const lookup = (async () => {
    try {
      const gameId = await findGameId(title, apiKey);
      const url = gameId ? await findGridUrl(gameId, apiKey) : null;
      cache.set(cacheKey, { at: Date.now(), url });
      return url;
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, lookup);
  return lookup;
}
