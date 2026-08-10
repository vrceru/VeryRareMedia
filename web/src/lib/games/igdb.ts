// Server-only. Looks up real trailer/screenshots/summary/publisher/developer/
// genres/age-rating/critic-score/languages for a game from IGDB, to enrich
// the Steam-style game detail page. Mirrors src/lib/games/coverArt.ts's
// shape: a dedicated error class signals "not configured" distinctly from
// "no match found" (which returns null), and every field on the result is
// independently nullable/empty so the page can render whatever is available.
//
// IGDB's auth runs through Twitch: a Client ID/Secret exchange for a
// short-lived app access token (OAuth2 client_credentials), which is then
// sent alongside every query. Unlike SteamGridDB/Genius's static bearer key,
// this token expires (~60 days) and is cached/refreshed here rather than
// re-requested on every call.
//
// Queries use IGDB's Apicalypse query language as a POST body — confirmed
// against IGDB's own documented query shape, not guessed. Exact numeric enum
// values for age_ratings below should be spot-checked against a real
// response the first time this runs against production data, the same way
// SteamGridDB's grid-scoring behavior was verified live rather than assumed.

import { cleanGameTitle } from "@/lib/games";

const TWITCH_TOKEN_URL = "https://id.twitch.tv/oauth2/token";
const IGDB_API_BASE = "https://api.igdb.com/v4";
const REQUEST_TIMEOUT_MS = 8000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_SCREENSHOTS = 8;

export class IgdbUnavailableError extends Error {}

export type IgdbImageSize = "cover_big" | "screenshot_huge" | "screenshot_med" | "1080p";

export function buildIgdbImageUrl(imageId: string, size: IgdbImageSize): string {
  return `https://images.igdb.com/igdb/image/upload/t_${size}/${imageId}.jpg`;
}

export interface IgdbAgeRating {
  organization: "ESRB" | "PEGI" | "Other";
  label: string;
}

export interface IgdbSimilarGame {
  name: string;
  coverUrl: string | null;
}

export interface IgdbGameData {
  summary: string | null;
  releaseDate: number | null;
  genres: string[];
  developers: string[];
  publishers: string[];
  screenshotUrls: string[];
  trailerYoutubeId: string | null;
  aggregatedRating: number | null;
  ageRatings: IgdbAgeRating[];
  languages: string[];
  similarGames: IgdbSimilarGame[];
}

interface TwitchTokenResponse {
  access_token: string;
  expires_in: number;
}

interface IgdbCompanyRef {
  name?: string;
}

interface IgdbInvolvedCompany {
  company?: IgdbCompanyRef;
  developer?: boolean;
  publisher?: boolean;
}

interface IgdbImageRef {
  image_id?: string;
}

interface IgdbVideo {
  video_id?: string;
  name?: string;
}

interface IgdbAgeRatingRef {
  category?: number;
  rating?: number;
}

interface IgdbLanguageSupport {
  language?: { name?: string };
}

interface IgdbSimilarGameRef {
  name?: string;
  cover?: IgdbImageRef;
}

interface IgdbGameResult {
  name?: string;
  summary?: string;
  first_release_date?: number;
  genres?: { name?: string }[];
  involved_companies?: IgdbInvolvedCompany[];
  screenshots?: IgdbImageRef[];
  videos?: IgdbVideo[];
  age_ratings?: IgdbAgeRatingRef[];
  aggregated_rating?: number;
  similar_games?: IgdbSimilarGameRef[];
  language_supports?: IgdbLanguageSupport[];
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

// AgeRatingCategory: which rating organization an age_ratings entry belongs to.
const AGE_RATING_CATEGORY: Record<number, "ESRB" | "PEGI" | "Other"> = {
  1: "ESRB",
  2: "PEGI",
};

// AgeRatingRating: IGDB uses one flat enum for the actual rating value across
// organizations. Values not recognized here are dropped rather than shown as
// "Unknown" — real data or nothing.
const AGE_RATING_LABEL: Record<number, string> = {
  1: "PEGI 3",
  2: "PEGI 7",
  3: "PEGI 12",
  4: "PEGI 16",
  5: "PEGI 18",
  6: "Rating Pending",
  7: "Early Childhood",
  8: "Everyone",
  9: "Everyone 10+",
  10: "Teen",
  11: "Mature",
  12: "Adults Only",
};

const globalForIgdb = globalThis as unknown as {
  __vrmIgdbTokenCache?: { token: string; expiresAt: number };
  __vrmIgdbGameCache?: Map<string, { at: number; data: IgdbGameData | null }>;
  __vrmIgdbInFlight?: Map<string, Promise<IgdbGameData | null>>;
};

const gameCache = globalForIgdb.__vrmIgdbGameCache ?? new Map<string, { at: number; data: IgdbGameData | null }>();
globalForIgdb.__vrmIgdbGameCache = gameCache;

const inFlight = globalForIgdb.__vrmIgdbInFlight ?? new Map<string, Promise<IgdbGameData | null>>();
globalForIgdb.__vrmIgdbInFlight = inFlight;

// Refreshed lazily on demand rather than on a timer — this app has no
// background job runner, and a request-triggered refresh is simpler and just
// as correct for a token that's good for ~60 days.
async function getAppAccessToken(clientId: string, clientSecret: string): Promise<string> {
  const cached = globalForIgdb.__vrmIgdbTokenCache;
  if (cached && cached.expiresAt - Date.now() > 5 * 60 * 1000) {
    return cached.token;
  }

  const response = await fetchWithTimeout(
    `${TWITCH_TOKEN_URL}?client_id=${encodeURIComponent(clientId)}&client_secret=${encodeURIComponent(clientSecret)}&grant_type=client_credentials`,
    { method: "POST" }
  );

  if (!response.ok) {
    throw new IgdbUnavailableError(`Twitch token request failed with status ${response.status}`);
  }

  const data = (await response.json()) as TwitchTokenResponse;
  const token = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  globalForIgdb.__vrmIgdbTokenCache = token;
  return token.token;
}

// IGDB's search is fuzzy and can surface an unrelated game above the actual
// match — prefer a hit whose normalized name lines up with what was asked
// for, falling back to the top hit if nothing does (same approach as
// coverArt.ts's findGameId and genius.ts's findSongUrl).
function pickBestMatch(title: string, results: IgdbGameResult[]): IgdbGameResult | null {
  if (results.length === 0) return null;

  const normalizedTitle = normalize(title);
  const bestMatch = results.find((result) => {
    if (!result.name) return false;
    const hitName = normalize(result.name);
    return hitName === normalizedTitle || hitName.includes(normalizedTitle) || normalizedTitle.includes(hitName);
  });

  return bestMatch ?? results[0];
}

// IGDB's videos field mixes real trailers in with gameplay walkthroughs,
// developer diaries, etc. — grabbing videos[0] regularly surfaces gameplay
// footage instead of an actual trailer. Prefer whichever entry's own name is
// labeled as a trailer; only fall back to the first video if none are.
function pickTrailerVideo(videos: IgdbVideo[]): string | null {
  const trailer = videos.find((video) => video.video_id && /trailer/i.test(video.name ?? ""));
  return trailer?.video_id ?? videos.find((video) => video.video_id)?.video_id ?? null;
}

function mapResult(result: IgdbGameResult): IgdbGameData {
  const ageRatings: IgdbAgeRating[] = [];
  for (const rating of result.age_ratings ?? []) {
    if (rating.category === undefined || rating.rating === undefined) continue;
    const label = AGE_RATING_LABEL[rating.rating];
    if (!label) continue;
    ageRatings.push({ organization: AGE_RATING_CATEGORY[rating.category] ?? "Other", label });
  }

  return {
    summary: result.summary?.trim() || null,
    releaseDate: result.first_release_date ?? null,
    genres: (result.genres ?? []).map((genre) => genre.name).filter((name): name is string => Boolean(name)),
    developers: (result.involved_companies ?? [])
      .filter((company) => company.developer && company.company?.name)
      .map((company) => company.company!.name!),
    publishers: (result.involved_companies ?? [])
      .filter((company) => company.publisher && company.company?.name)
      .map((company) => company.company!.name!),
    screenshotUrls: (result.screenshots ?? [])
      .map((screenshot) => screenshot.image_id)
      .filter((id): id is string => Boolean(id))
      .slice(0, MAX_SCREENSHOTS)
      .map((id) => buildIgdbImageUrl(id, "screenshot_huge")),
    trailerYoutubeId: pickTrailerVideo(result.videos ?? []),
    aggregatedRating:
      result.aggregated_rating !== undefined ? Math.round(result.aggregated_rating) : null,
    ageRatings,
    languages: (result.language_supports ?? [])
      .map((support) => support.language?.name)
      .filter((name): name is string => Boolean(name))
      .filter((name, index, all) => all.indexOf(name) === index),
    similarGames: (result.similar_games ?? [])
      .filter((game) => game.name)
      .map((game) => ({
        name: game.name!,
        coverUrl: game.cover?.image_id ? buildIgdbImageUrl(game.cover.image_id, "cover_big") : null,
      })),
  };
}

async function queryIgdb(title: string, clientId: string, token: string): Promise<IgdbGameData | null> {
  const searchTitle = cleanGameTitle(title);
  const query = `search "${searchTitle.replace(/"/g, '')}"; fields name, summary, first_release_date, ` +
    `genres.name, involved_companies.company.name, involved_companies.developer, involved_companies.publisher, ` +
    `screenshots.image_id, videos.video_id, videos.name, age_ratings.category, age_ratings.rating, aggregated_rating, ` +
    `similar_games.name, similar_games.cover.image_id, language_supports.language.name; limit 5;`;

  const response = await fetchWithTimeout(`${IGDB_API_BASE}/games`, {
    method: "POST",
    headers: {
      "Client-ID": clientId,
      Authorization: `Bearer ${token}`,
      "Content-Type": "text/plain",
    },
    body: query,
  });

  if (!response.ok) return null;

  const results = (await response.json()) as IgdbGameResult[];
  const bestMatch = pickBestMatch(title, results);
  return bestMatch ? mapResult(bestMatch) : null;
}

// `platform` is accepted for future use (e.g. filtering IGDB's own platform
// IDs) but not sent as a query filter today — the ROM library's platform
// folder names don't map cleanly onto IGDB's platform IDs without a separate
// static table, and title-only search is a reasonable starting point.
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- kept in the signature for future platform-filtered queries, see comment above
export async function getIgdbGameData(title: string, _platform: string): Promise<IgdbGameData | null> {
  const clientId = process.env.IGDB_CLIENT_ID;
  const clientSecret = process.env.IGDB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new IgdbUnavailableError("IGDB_CLIENT_ID/IGDB_CLIENT_SECRET are not configured");
  }

  const cacheKey = normalize(title);
  const cached = gameCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.data;
  }

  const existingLookup = inFlight.get(cacheKey);
  if (existingLookup) return existingLookup;

  const lookup = (async () => {
    try {
      const token = await getAppAccessToken(clientId, clientSecret);
      const data = await queryIgdb(title, clientId, token);
      gameCache.set(cacheKey, { at: Date.now(), data });
      return data;
    } finally {
      inFlight.delete(cacheKey);
    }
  })();

  inFlight.set(cacheKey, lookup);
  return lookup;
}
