// Server-only. Auto-derived genre categorization for flat-file ROM games,
// which (per scanner.ts) have no game.json sidecar support at all — a flat
// file's genreIds is always empty, so it can never show up on a genre page
// or in the sidebar's genre list. Rather than requiring a JSON sidecar to be
// hand-authored per ROM, this fills the gap opportunistically: whenever a
// game's detail page resolves real IGDB genre data, the matching local
// genre ids are cached here, keyed by game id, and merged back into that
// game's entry on the next library scan (see scanner.ts).
//
// Deliberate limitation, not a bug: a game only gets categorized correctly
// after its detail page has been opened at least once — proactively
// querying IGDB for every ROM just to render a browse grid would be far too
// costly and slow. Local game.json genres (folder-per-game layout) always
// take precedence and are never overridden by this cache.
//
// Same writable-storage pattern as src/lib/games/wishlist.ts: a single
// shared JSON file, no locking (household scale — a same-millisecond write
// race just loses one update, not a correctness issue).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { logServerError } from "@/lib/logger";
import { getGameGenreByName } from "@/lib/games";

const FILENAME = "genre-overrides.json";

function getDataRoot(): string {
  const configured = process.env.GAME_GENRE_CACHE_PATH?.trim();
  return configured && configured.length > 0 ? configured : "/app/data/genre-cache";
}

function getFilePath(): string {
  return path.join(getDataRoot(), FILENAME);
}

type GenreOverrideMap = Record<string, string[]>;

function isGenreOverrideMap(value: unknown): value is GenreOverrideMap {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value as Record<string, unknown>).every(
      (ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string")
    )
  );
}

async function readOverrides(): Promise<GenreOverrideMap> {
  try {
    const raw = await readFile(getFilePath(), "utf-8");
    const data: unknown = JSON.parse(raw);
    return isGenreOverrideMap(data) ? data : {};
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    logServerError("genreOverrides: reading cache", error);
    return {};
  }
}

// Bulk read for scanner.ts to merge into a whole-library scan without one
// file read per game.
export async function getGenreOverrides(): Promise<GenreOverrideMap> {
  return readOverrides();
}

export async function setGenreOverride(gameId: string, genreIds: string[]): Promise<void> {
  if (genreIds.length === 0) return;

  try {
    const overrides = await readOverrides();
    const existing = overrides[gameId] ?? [];
    const merged = Array.from(new Set([...existing, ...genreIds]));
    if (merged.length === existing.length && merged.every((id) => existing.includes(id))) return;

    overrides[gameId] = merged;
    await mkdir(getDataRoot(), { recursive: true });
    await writeFile(getFilePath(), JSON.stringify(overrides), "utf-8");
  } catch (error) {
    // Best-effort background enrichment — a write failure here shouldn't be
    // visible to the user or block the detail page they're actually here
    // for, unlike a Wishlist toggle failing (which the button surfaces).
    logServerError(`genreOverrides: writing ${gameId}`, error);
  }
}

// Local/explicit genres (a folder-per-game game.json) always take
// precedence and are never overridden — this only fills the gap for a game
// scanner.ts found with no genreIds at all.
export async function cacheGenresFromIgdb(
  gameId: string,
  currentGenreIds: string[],
  igdbGenreNames: string[]
): Promise<void> {
  if (currentGenreIds.length > 0) return;

  const matchedIds = igdbGenreNames
    .map((name) => getGameGenreByName(name)?.id)
    .filter((id): id is string => Boolean(id));

  await setGenreOverride(gameId, matchedIds);
}
