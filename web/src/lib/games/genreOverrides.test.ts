import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cacheGenresFromIgdb, getGenreOverrides, setGenreOverride } from "@/lib/games/genreOverrides";

describe("genre overrides", () => {
  const originalPath = process.env.GAME_GENRE_CACHE_PATH;
  let scratchDir: string;

  beforeEach(async () => {
    scratchDir = await mkdtemp(path.join(tmpdir(), "vrm-genre-cache-test-"));
    process.env.GAME_GENRE_CACHE_PATH = scratchDir;
  });

  afterEach(async () => {
    process.env.GAME_GENRE_CACHE_PATH = originalPath;
    await rm(scratchDir, { recursive: true, force: true });
  });

  it("returns an empty map when nothing has been cached yet", async () => {
    expect(await getGenreOverrides()).toEqual({});
  });

  it("stores and reads back a game's overridden genre ids", async () => {
    await setGenreOverride("game-1", ["ggenre-7"]);
    expect(await getGenreOverrides()).toEqual({ "game-1": ["ggenre-7"] });
  });

  it("merges repeated writes for the same game without duplicating ids", async () => {
    await setGenreOverride("game-1", ["ggenre-7"]);
    await setGenreOverride("game-1", ["ggenre-7", "ggenre-1"]);
    expect(await getGenreOverrides()).toEqual({ "game-1": ["ggenre-7", "ggenre-1"] });
  });

  it("does nothing when given no genre ids", async () => {
    await setGenreOverride("game-1", []);
    expect(await getGenreOverrides()).toEqual({});
  });

  describe("cacheGenresFromIgdb", () => {
    it("matches IGDB genre names against the local taxonomy and caches the ids", async () => {
      await cacheGenresFromIgdb("game-1", [], ["Racing"]);
      const overrides = await getGenreOverrides();
      expect(overrides["game-1"]).toEqual(["ggenre-7"]);
    });

    it("drops IGDB genre names with no local match, never fabricating one", async () => {
      await cacheGenresFromIgdb("game-1", [], ["Some Made Up Genre"]);
      expect(await getGenreOverrides()).toEqual({});
    });

    it("never overrides a game that already has a local/explicit genre", async () => {
      await cacheGenresFromIgdb("game-1", ["ggenre-1"], ["Racing"]);
      expect(await getGenreOverrides()).toEqual({});
    });
  });
});
