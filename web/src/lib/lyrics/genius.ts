// The token stays on the server and is sent only to the Genius search API.
import * as cheerio from "cheerio";

const REQUEST_TIMEOUT_MS = 8000;

export class LyricsUnavailableError extends Error {}

interface GeniusSearchResponse {
  response: {
    hits: {
      result: {
        title: string;
        primary_artist: { name: string };
        artist_names?: string;
        url: string;
      };
    }[];
  };
}

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/['’]/g, "")
    .replace(/\s*\((?:feat\.?|ft\.?)\s+[^)]*\)\s*$/iu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

async function fetchWithTimeout(url: URL, init?: RequestInit): Promise<Response> {
  return fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
}

async function findSongUrl(title: string, artistName: string, accessToken: string): Promise<URL | null> {
  const query = new URL("https://api.genius.com/search");
  query.searchParams.set("q", [title, artistName].filter(Boolean).join(" "));
  const response = await fetchWithTimeout(query, { headers: { Authorization: "Bearer " + accessToken } });

  if (response.status === 401 || response.status === 403) {
    throw new LyricsUnavailableError("Genius rejected the configured access token");
  }
  if (!response.ok) throw new Error("Genius search returned HTTP " + response.status);

  const data = (await response.json()) as GeniusSearchResponse;
  const requestedTitle = normalize(title);
  const requestedArtist = normalize(artistName);
  if (!requestedTitle) return null;

  for (const { result } of data.response.hits) {
    if (normalize(result.title) !== requestedTitle) continue;
    if (
      requestedArtist &&
      normalize(result.primary_artist.name) !== requestedArtist &&
      normalize(result.artist_names ?? "") !== requestedArtist
    ) continue;

    const url = URL.parse(result.url);
    if (url?.origin === "https://genius.com" && !url.username && !url.password) return url;
  }

  return null;
}

async function readLyricsPage(url: URL): Promise<string | null> {
  const response = await fetchWithTimeout(url);
  if (response.status === 404) return null;
  if (!response.ok) throw new LyricsUnavailableError("Genius lyrics page returned HTTP " + response.status);

  const $ = cheerio.load(await response.text());
  const containers = $("[data-lyrics-container='true']");
  containers.find("[data-exclude-from-selection='true']").remove();
  containers.find("br").replaceWith("\n");

  const lyrics = containers
    .map((_, element) => $(element).text().trim())
    .get()
    .filter(Boolean)
    .join("\n\n")
    // Older pages include the contributor heading inside the lyrics container.
    .replace(/^\d+\s+Contributors[^\n]{0,500}?Lyrics(?=\s|\[)/u, "")
    .trim();

  return lyrics || null;
}

export interface LyricsResult {
  lyrics: string | null;
  geniusUrl: string;
}

export async function getLyrics(title: string, artistName: string): Promise<LyricsResult | null> {
  const accessToken = process.env.GENIUS_ACCESS_TOKEN?.trim();
  if (!accessToken) {
    throw new LyricsUnavailableError("GENIUS_ACCESS_TOKEN is not configured");
  }

  const url = await findSongUrl(title, artistName, accessToken);
  if (!url) return null;

  const lyrics = await readLyricsPage(url);
  return { lyrics, geniusUrl: url.href };
}
