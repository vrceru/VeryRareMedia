// Server-only module: reads process.env.GENIUS_ACCESS_TOKEN. Genius's search
// API returns song metadata only — there is no official endpoint that returns
// lyrics text — so the lyrics themselves come from parsing the same page a
// browser would render, which is the standard approach every lyrics
// integration takes in the absence of a real lyrics API.

import * as cheerio from "cheerio";

const GENIUS_API_BASE = "https://api.genius.com";
const REQUEST_TIMEOUT_MS = 8000;

export class LyricsUnavailableError extends Error {}

interface GeniusSearchHit {
  result: {
    title: string;
    primary_artist: { name: string };
    url: string;
  };
}

interface GeniusSearchResponse {
  response: { hits: GeniusSearchHit[] };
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

// Genius's search is fuzzy and often returns covers/remixes/other artists
// above the actual match — prefer a hit whose title and artist both loosely
// match what was asked for, falling back to the top hit if nothing does.
async function findSongUrl(
  title: string,
  artistName: string,
  accessToken: string
): Promise<string | null> {
  const response = await fetchWithTimeout(
    `${GENIUS_API_BASE}/search?q=${encodeURIComponent(`${title} ${artistName}`)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!response.ok) return null;

  const data = (await response.json()) as GeniusSearchResponse;
  const hits = data.response.hits;
  if (hits.length === 0) return null;

  const normalizedTitle = normalize(title);
  const normalizedArtist = normalize(artistName);

  const bestMatch = hits.find(({ result }) => {
    const hitTitle = normalize(result.title);
    const hitArtist = normalize(result.primary_artist.name);
    const titleMatches = hitTitle.includes(normalizedTitle) || normalizedTitle.includes(hitTitle);
    const artistMatches =
      normalizedArtist.length === 0 ||
      hitArtist.includes(normalizedArtist) ||
      normalizedArtist.includes(hitArtist);
    return titleMatches && artistMatches;
  });

  return (bestMatch ?? hits[0]).result.url;
}

async function scrapeLyrics(url: string): Promise<string | null> {
  const response = await fetchWithTimeout(url);
  if (!response.ok) return null;

  const html = await response.text();
  const $ = cheerio.load(html);
  const containers = $("[data-lyrics-container='true']");
  if (containers.length === 0) return null;

  containers.find("br").replaceWith("\n");

  const sections = containers
    .map((_, element) => $(element).text().trim())
    .get()
    .filter(Boolean);

  let lyrics = sections.join("\n\n").trim();

  // Genius renders a "37 ContributorsTranslations...<Title> Lyrics" header as
  // plain text at the very start of the first container. Strip through the
  // last "Lyrics" marker within a bounded prefix so a song whose actual
  // lyrics happen to contain that word later is never touched.
  const headerEnd = lyrics.slice(0, 200).lastIndexOf("Lyrics");
  if (headerEnd !== -1) {
    lyrics = lyrics.slice(headerEnd + "Lyrics".length).trimStart();
  }

  return lyrics.length > 0 ? lyrics : null;
}

export interface LyricsResult {
  lyrics: string;
  geniusUrl: string;
}

export async function getLyrics(title: string, artistName: string): Promise<LyricsResult | null> {
  const accessToken = process.env.GENIUS_ACCESS_TOKEN;
  if (!accessToken) {
    throw new LyricsUnavailableError("GENIUS_ACCESS_TOKEN is not configured");
  }

  const url = await findSongUrl(title, artistName, accessToken);
  if (!url) return null;

  const lyrics = await scrapeLyrics(url);
  if (!lyrics) return null;

  return { lyrics, geniusUrl: url };
}
