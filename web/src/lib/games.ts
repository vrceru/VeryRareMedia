// Client-safe types + pure helpers for the Games library. No filesystem or
// env access here — this module is imported by client components
// (GameToolbar.tsx), and the real disk-backed catalog lives in
// src/lib/games/scanner.ts, which is server-only.

export interface GameGenre {
  id: string;
  name: string;
  description: string;
}

// ROM filenames/folder names (No-Intro/Redump/GoodSet-style naming, the
// convention most real-world emulator libraries use) almost always carry a
// parenthetical or bracketed region/language/revision tag — "(USA, Europe)",
// "(En,Fr,De,Es,It)", "(Rev 1)", "[!]" — that's metadata, not part of the
// game's actual name. Strips all of it so titles read cleanly everywhere
// (cards, hero, detail page) and so external lookups (IGDB, SteamGridDB)
// search on the real title instead of choking on the extra tags.
export function cleanGameTitle(rawTitle: string): string {
  const cleaned = rawTitle.replace(/[\(\[][^()[\]]*[\)\]]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned : rawTitle;
}

// Real platforms (PS2, PS3, Xbox 360, GameCube, various Nintendo systems...)
// are far more varied than a fixed set — this is just whatever the library's
// platform folder is named.
export type GamePlatform = string;

export type GameRating = "Everyone" | "Teen" | "Mature";

export interface Game {
  id: string;
  title: string;
  platform: GamePlatform;
  genreIds: string[];
  releaseYear?: number;
  developer?: string;
  rating?: GameRating;
  players?: string;
  description?: string;
}

const GENRE_INFO: { name: string; description: string }[] = [
  { name: "Action", description: "Fast reflexes, faster stakes." },
  { name: "Adventure", description: "Worlds built to get lost in." },
  { name: "RPG", description: "Choices, stats, and stories that stick." },
  { name: "Strategy", description: "Think three moves ahead." },
  { name: "Simulation", description: "Systems worth mastering." },
  { name: "Puzzle", description: "One more try, every time." },
  { name: "Racing", description: "First to the line wins." },
  { name: "Fighting", description: "One-on-one, no excuses." },
  { name: "Sports", description: "The arena, reimagined." },
  { name: "Platformer", description: "Precision jumps, tight controls." },
  { name: "Shooter", description: "Aim true, move faster." },
  { name: "Horror", description: "Turn back if you dare." },
  { name: "Arcade", description: "Pick up and play." },
  { name: "Party", description: "Better with friends." },
];

export const GAME_GENRES: GameGenre[] = GENRE_INFO.map((info, index) => ({
  id: `ggenre-${index + 1}`,
  name: info.name,
  description: info.description,
}));

export function getGameGenreById(id: string): GameGenre | undefined {
  return GAME_GENRES.find((genre) => genre.id === id);
}

export function getGameGenreByName(name: string): GameGenre | undefined {
  return GAME_GENRES.find((genre) => genre.name.toLowerCase() === name.toLowerCase());
}

export type GameSortOption = "title-asc" | "title-desc" | "newest" | "oldest";

interface GameFilterOptions {
  query: string;
  platform?: GamePlatform | null;
  genreId?: string | null;
  sort?: GameSortOption;
}

export function filterGames(
  games: Game[],
  { query, platform, genreId, sort = "title-asc" }: GameFilterOptions
): Game[] {
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = games.filter((game) => {
    const matchesQuery =
      normalizedQuery.length === 0 || game.title.toLowerCase().includes(normalizedQuery);
    const matchesPlatform = !platform || game.platform === platform;
    const matchesGenre = !genreId || game.genreIds.includes(genreId);
    return matchesQuery && matchesPlatform && matchesGenre;
  });

  const sorted = [...filtered];

  switch (sort) {
    case "title-desc":
      return sorted.sort((a, b) => b.title.localeCompare(a.title));
    case "newest":
      return sorted.sort((a, b) => (b.releaseYear ?? 0) - (a.releaseYear ?? 0));
    case "oldest":
      return sorted.sort((a, b) => (a.releaseYear ?? Infinity) - (b.releaseYear ?? Infinity));
    case "title-asc":
    default:
      return sorted.sort((a, b) => a.title.localeCompare(b.title));
  }
}
