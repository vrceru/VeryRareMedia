// Server-only. Scans a real directory tree of game files on disk and turns
// it into the catalog the app renders — the first filesystem-reading code in
// this codebase (everything else talks to Jellyfin/other services over
// HTTP). Never import this from a "use client" file: it pulls in node:fs.
//
// Two layouts are supported directly under GAMES_LIBRARY_PATH/<Platform>/:
//   - A subfolder per game (GAMES_LIBRARY_PATH/<Platform>/<Title>/<file>),
//     which can carry an optional cover.jpg/cover.png and an optional
//     game.json sidecar for metadata overrides.
//   - A single file directly in the platform folder (the common real-world
//     layout for emulator front-ends like PCSX2/RetroArch — one .chd/.iso
//     per game, no per-game folder). Title comes from the filename; no
//     cover/game.json support for this simpler case.
// No database — this mirrors how every self-hosted media server (including
// Jellyfin itself) ingests a library: you place files on disk, the app
// scans them.
//
// Security model: the client never sends or sees a real path, only an
// opaque id derived from each game folder's location. getGameEntry() is the
// only function that accepts client-supplied input; resolveDownloadTarget()
// (the only place that picks an actual file to serve) allow-lists a
// game.json-specified filename against the real directory listing rather
// than trusting it outright.

import { createHash } from "node:crypto";
import type { Dirent, Stats } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { logServerError } from "@/lib/logger";
import { cleanGameTitle, getGameGenreByName, type Game, type GameRating } from "@/lib/games";
import { getGenreOverrides } from "@/lib/games/genreOverrides";

const COVER_FILENAMES = ["cover.jpg", "cover.jpeg", "cover.png"];
const SIDECAR_FILENAME = "game.json";
const SCAN_CACHE_TTL_MS = 60_000;
const RATINGS: GameRating[] = ["Everyone", "Teen", "Mature"];

// A stray non-ROM file sitting loose in a platform folder (notes, box art
// someone dropped there, OS junk) shouldn't show up as a fake "game" in the
// flat-file layout. ROM extensions are far too varied to allow-list, so this
// denylist only filters the common non-game case.
const IGNORED_FLAT_FILE_EXTENSIONS = new Set([
  ".txt", ".nfo", ".md", ".jpg", ".jpeg", ".png", ".json", ".db", ".ini", ".url", ".lnk",
]);

export interface GameEntry extends Game {
  /**
   * Absolute path to the game's own folder (folder-per-game layout) or to
   * the platform folder (flat-file layout) — never exposed outside this
   * module.
   */
  entryPath: string;
  /**
   * Set only for a flat-file game (a single file directly inside its
   * platform folder, no subfolder) — the exact filename to serve. Null for
   * a folder-per-game entry, where resolveDownloadTarget figures out which
   * file inside the folder to serve.
   */
  directFile: string | null;
  hasCover: boolean;
  addedAt: number;
}

function getLibraryRoot(): string | null {
  const root = process.env.GAMES_LIBRARY_PATH;
  return root && root.trim().length > 0 ? root : null;
}

function idFor(relativePath: string): string {
  const normalized = relativePath.split(path.sep).join("/");
  return createHash("sha256").update(normalized).digest("hex").slice(0, 20);
}

interface GameJsonOverrides {
  title?: string;
  developer?: string;
  releaseYear?: number;
  rating?: GameRating;
  players?: string;
  description?: string;
  genres?: string[];
  file?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// game.json is user-authored config on disk, not app-controlled data — every
// field is optional and individually validated; a malformed or partially
// invalid file degrades to defaults for the bad fields rather than being
// rejected outright or crashing the whole scan.
function parseSidecar(raw: string): GameJsonOverrides {
  const data: unknown = JSON.parse(raw);
  if (!isPlainObject(data)) return {};

  const overrides: GameJsonOverrides = {};

  if (typeof data.title === "string" && data.title.trim().length > 0) {
    overrides.title = data.title.trim().slice(0, 200);
  }
  if (typeof data.developer === "string") {
    overrides.developer = data.developer.trim().slice(0, 200);
  }
  if (typeof data.releaseYear === "number" && Number.isInteger(data.releaseYear)) {
    const currentYear = new Date().getFullYear();
    if (data.releaseYear >= 1970 && data.releaseYear <= currentYear + 1) {
      overrides.releaseYear = data.releaseYear;
    }
  }
  if (typeof data.rating === "string" && (RATINGS as string[]).includes(data.rating)) {
    overrides.rating = data.rating as GameRating;
  }
  if (typeof data.players === "string") {
    overrides.players = data.players.trim().slice(0, 100);
  }
  if (typeof data.description === "string") {
    overrides.description = data.description.trim().slice(0, 2000);
  }
  if (Array.isArray(data.genres)) {
    overrides.genres = data.genres.filter((g): g is string => typeof g === "string");
  }
  if (typeof data.file === "string" && data.file.trim().length > 0) {
    overrides.file = data.file.trim();
  }

  return overrides;
}

async function readSidecar(gameDir: string): Promise<GameJsonOverrides> {
  try {
    const raw = await readFile(path.join(gameDir, SIDECAR_FILENAME), "utf-8");
    return parseSidecar(raw);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    logServerError(`games scanner: ${SIDECAR_FILENAME} at ${gameDir}`, error);
    return {};
  }
}

// Dirent.isDirectory()/isFile() report the raw entry type without following
// symlinks or NTFS junctions — a junction reports isSymbolicLink() === true
// and isDirectory() === false, even though it points at a real directory.
// Pointing a platform folder at an existing collection elsewhere on disk via
// a symlink/junction is a completely normal way to organize a library like
// this, so entries are resolved through stat() (which does follow them)
// rather than trusted at face value.
async function resolveEntryKind(fullPath: string, entry: Dirent): Promise<"directory" | "file" | null> {
  if (entry.isDirectory()) return "directory";
  if (entry.isFile()) return "file";
  if (!entry.isSymbolicLink()) return null;

  try {
    const targetStat = await stat(fullPath);
    if (targetStat.isDirectory()) return "directory";
    if (targetStat.isFile()) return "file";
  } catch (error) {
    logServerError(`games scanner: resolving symlink ${fullPath}`, error);
  }
  return null;
}

function detectCover(filenames: string[]): boolean {
  const lower = new Set(filenames.map((name) => name.toLowerCase()));
  return COVER_FILENAMES.some((name) => lower.has(name));
}

async function buildFolderGameEntry(root: string, platform: string, gameDir: string): Promise<GameEntry | null> {
  let filenames: string[];
  let folderStat: Awaited<ReturnType<typeof stat>>;

  try {
    filenames = await readdir(gameDir);
    folderStat = await stat(gameDir);
  } catch (error) {
    logServerError(`games scanner: reading ${gameDir}`, error);
    return null;
  }

  const overrides = await readSidecar(gameDir);
  const folderTitle = path.basename(gameDir);
  const title = overrides.title ?? cleanGameTitle(folderTitle);

  const genreIds = (overrides.genres ?? [])
    .map((name) => getGameGenreByName(name)?.id)
    .filter((id): id is string => id !== undefined);

  const relativePath = path.relative(root, gameDir);

  return {
    id: idFor(relativePath),
    title,
    platform,
    genreIds,
    releaseYear: overrides.releaseYear ?? folderStat.birthtime.getFullYear(),
    developer: overrides.developer ?? "Unknown",
    rating: overrides.rating ?? "Everyone",
    players: overrides.players ?? "1 Player",
    description: overrides.description ?? `A ${platform} title in the library.`,
    entryPath: gameDir,
    directFile: null,
    hasCover: detectCover(filenames),
    addedAt: folderStat.mtimeMs,
  };
}

function buildFlatFileGameEntry(
  root: string,
  platform: string,
  platformDir: string,
  filename: string,
  fileStat: Stats
): GameEntry {
  const ext = path.extname(filename);
  const title = cleanGameTitle(filename.slice(0, filename.length - ext.length));
  const relativePath = path.relative(root, path.join(platformDir, filename));

  return {
    id: idFor(relativePath),
    title,
    platform,
    genreIds: [],
    releaseYear: fileStat.birthtime.getFullYear(),
    developer: "Unknown",
    rating: "Everyone",
    players: "1 Player",
    description: `A ${platform} title in the library.`,
    entryPath: platformDir,
    directFile: filename,
    hasCover: false,
    addedAt: fileStat.mtimeMs,
  };
}

async function scanGamesLibraryUncached(): Promise<GameEntry[]> {
  const root = getLibraryRoot();
  if (!root) return [];

  let rootEntries: Dirent[];
  try {
    rootEntries = await readdir(root, { withFileTypes: true });
  } catch (error) {
    logServerError("games scanner: reading GAMES_LIBRARY_PATH", error);
    return [];
  }

  const platformDirs: string[] = [];
  for (const entry of rootEntries) {
    const kind = await resolveEntryKind(path.join(root, entry.name), entry);
    if (kind === "directory") platformDirs.push(entry.name);
  }

  const games: GameEntry[] = [];

  for (const platform of platformDirs) {
    const platformDir = path.join(root, platform);
    let children: Dirent[];

    try {
      children = await readdir(platformDir, { withFileTypes: true });
    } catch (error) {
      logServerError(`games scanner: reading platform folder ${platformDir}`, error);
      continue;
    }

    for (const child of children) {
      const kind = await resolveEntryKind(path.join(platformDir, child.name), child);

      if (kind === "directory") {
        const entry = await buildFolderGameEntry(root, platform, path.join(platformDir, child.name));
        if (entry) games.push(entry);
        continue;
      }

      if (kind !== "file") continue;
      if (child.name === SIDECAR_FILENAME) continue;
      if (IGNORED_FLAT_FILE_EXTENSIONS.has(path.extname(child.name).toLowerCase())) continue;

      try {
        const fileStat = await stat(path.join(platformDir, child.name));
        games.push(buildFlatFileGameEntry(root, platform, platformDir, child.name, fileStat));
      } catch (error) {
        logServerError(`games scanner: reading ${path.join(platformDir, child.name)}`, error);
      }
    }
  }

  // Flat-file games (no game.json support at all) never get a genreIds from
  // scanning alone — fill the gap from whatever's been auto-derived from
  // IGDB so far (see genreOverrides.ts). A game with an explicit local
  // genre (from a folder-per-game game.json) is left untouched.
  const overrides = await getGenreOverrides();
  for (const game of games) {
    if (game.genreIds.length === 0 && overrides[game.id]?.length) {
      game.genreIds = overrides[game.id];
    }
  }

  return games;
}

// Pinned to globalThis for the same reason as src/lib/auth/session.ts —
// Turbopack can load this module as separate instances for Route Handlers
// vs. Server Components, which would otherwise split the "shared" cache.
const globalForGames = globalThis as unknown as {
  __vrmGamesScanCache?: { at: number; entries: GameEntry[] };
};

async function scanGamesLibrary(): Promise<GameEntry[]> {
  const cached = globalForGames.__vrmGamesScanCache;
  if (cached && Date.now() - cached.at < SCAN_CACHE_TTL_MS) {
    return cached.entries;
  }

  const entries = await scanGamesLibraryUncached();
  globalForGames.__vrmGamesScanCache = { at: Date.now(), entries };
  return entries;
}

function toGame(entry: GameEntry): Game {
  return {
    id: entry.id,
    title: entry.title,
    platform: entry.platform,
    genreIds: entry.genreIds,
    releaseYear: entry.releaseYear,
    developer: entry.developer,
    rating: entry.rating,
    players: entry.players,
    description: entry.description,
  };
}

export async function getAllGames(): Promise<Game[]> {
  return (await scanGamesLibrary()).map(toGame);
}

export async function getPlatforms(): Promise<string[]> {
  const entries = await scanGamesLibrary();
  return Array.from(new Set(entries.map((entry) => entry.platform))).sort();
}

export async function getGamesForPlatform(platform: string): Promise<Game[]> {
  const entries = await scanGamesLibrary();
  return entries.filter((entry) => entry.platform === platform).map(toGame);
}

export async function getGamesForGenre(genreId: string): Promise<Game[]> {
  const entries = await scanGamesLibrary();
  return entries.filter((entry) => entry.genreIds.includes(genreId)).map(toGame);
}

export async function getGameById(id: string): Promise<Game | null> {
  const entries = await scanGamesLibrary();
  const entry = entries.find((candidate) => candidate.id === id);
  return entry ? toGame(entry) : null;
}

export async function getGameEntry(id: string): Promise<GameEntry | null> {
  const entries = await scanGamesLibrary();
  return entries.find((candidate) => candidate.id === id) ?? null;
}

export async function getSimilarGames(game: Game, count = 6): Promise<Game[]> {
  const entries = await scanGamesLibrary();
  return entries
    .filter(
      (candidate) =>
        candidate.id !== game.id && candidate.genreIds.some((id) => game.genreIds.includes(id))
    )
    .slice(0, count)
    .map(toGame);
}

export async function getRecentlyAddedGames(count = 6): Promise<Game[]> {
  const entries = await scanGamesLibrary();
  return [...entries]
    .sort((a, b) => b.addedAt - a.addedAt)
    .slice(0, count)
    .map(toGame);
}

export async function hasCoverImage(id: string): Promise<string | null> {
  const entry = await getGameEntry(id);
  if (!entry || !entry.hasCover || entry.directFile) return null;

  for (const filename of COVER_FILENAMES) {
    try {
      await stat(path.join(entry.entryPath, filename));
      return path.join(entry.entryPath, filename);
    } catch {
      // try the next candidate filename
    }
  }
  return null;
}

export interface DownloadTarget {
  absolutePath: string;
  size: number;
  filename: string;
}

// Only called by the download route. Resolving the actual file to serve is
// deliberately lazy (not done during scanning) so a grid page rendering
// dozens of cards doesn't stat every candidate file in every game folder.
export async function resolveDownloadTarget(entry: GameEntry): Promise<DownloadTarget | null> {
  // Flat-file layout: the entry already names its exact, pre-scanned file —
  // no ambiguity, no directory listing needed.
  if (entry.directFile) {
    const absolutePath = path.join(entry.entryPath, entry.directFile);
    try {
      const fileStat = await stat(absolutePath);
      return { absolutePath, size: fileStat.size, filename: entry.directFile };
    } catch (error) {
      logServerError(`games scanner: resolving download for ${entry.id}`, error);
      return null;
    }
  }

  let dirents: Dirent[];
  try {
    dirents = await readdir(entry.entryPath, { withFileTypes: true });
  } catch (error) {
    logServerError(`games scanner: resolving download for ${entry.id}`, error);
    return null;
  }

  // Subdirectories must never end up as the chosen target: the download route
  // streams this path with createReadStream, which fails with EISDIR on a
  // directory — mid-response, after a 200 has already gone out. A game folder
  // holding only subfolders (a multi-disc rip laid out as Disc 1/, Disc 2/)
  // would otherwise hand the browser a download that dies on the first read.
  // resolveEntryKind (not Dirent.isFile) so a symlinked/junctioned ROM still
  // counts as a file, matching how the scan itself walks the library.
  const candidates: string[] = [];
  for (const dirent of dirents) {
    const lower = dirent.name.toLowerCase();
    if (lower === SIDECAR_FILENAME || COVER_FILENAMES.includes(lower)) continue;

    const kind = await resolveEntryKind(path.join(entry.entryPath, dirent.name), dirent);
    if (kind === "file") candidates.push(dirent.name);
  }

  if (candidates.length === 0) return null;

  const overrides = await readSidecar(entry.entryPath);
  // Allow-list: the requested filename must be one that's actually in this
  // exact directory — never trust game.json's `file` field on its own.
  let chosen = overrides.file && candidates.includes(overrides.file) ? overrides.file : null;

  if (!chosen) {
    let largest: { name: string; size: number } | null = null;
    for (const name of candidates) {
      const fileStat = await stat(path.join(entry.entryPath, name));
      if (!largest || fileStat.size > largest.size) {
        largest = { name, size: fileStat.size };
      }
    }
    chosen = largest?.name ?? null;
  }

  if (!chosen) return null;

  const absolutePath = path.join(entry.entryPath, chosen);
  const fileStat = await stat(absolutePath);

  return { absolutePath, size: fileStat.size, filename: chosen };
}
