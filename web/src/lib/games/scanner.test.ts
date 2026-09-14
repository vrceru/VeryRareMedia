import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolveDownloadTarget, type GameEntry } from "@/lib/games/scanner";

// Real disk I/O against a scratch temp directory, same approach as
// wishlist.test.ts — this module's whole job is reading a real directory tree.
function entryFor(entryPath: string, directFile: string | null = null): GameEntry {
  return {
    id: "test-id",
    title: "Test Game",
    platform: "PS2",
    genreIds: [],
    releaseYear: 2004,
    developer: "Unknown",
    rating: "Everyone",
    players: "1 Player",
    description: "A PS2 title in the library.",
    entryPath,
    directFile,
    hasCover: false,
    addedAt: 0,
  };
}

describe("resolveDownloadTarget", () => {
  let scratchDir: string;

  beforeEach(async () => {
    scratchDir = await mkdtemp(path.join(tmpdir(), "vrm-scanner-test-"));
  });

  afterEach(async () => {
    await rm(scratchDir, { recursive: true, force: true });
  });

  it("serves the named file for a flat-file entry", async () => {
    await writeFile(path.join(scratchDir, "Game.iso"), "rom-bytes");

    const target = await resolveDownloadTarget(entryFor(scratchDir, "Game.iso"));

    expect(target?.filename).toBe("Game.iso");
    expect(target?.size).toBe("rom-bytes".length);
  });

  it("returns null for a flat-file entry whose file has since disappeared", async () => {
    expect(await resolveDownloadTarget(entryFor(scratchDir, "Gone.iso"))).toBeNull();
  });

  it("picks the largest real file in a folder-per-game entry", async () => {
    await writeFile(path.join(scratchDir, "readme.txt"), "x");
    await writeFile(path.join(scratchDir, "Game.iso"), "rom-bytes-much-longer");

    const target = await resolveDownloadTarget(entryFor(scratchDir));

    expect(target?.filename).toBe("Game.iso");
  });

  it("ignores the game.json sidecar and cover art when picking a file", async () => {
    await writeFile(path.join(scratchDir, "game.json"), JSON.stringify({ title: "x".repeat(400) }));
    await writeFile(path.join(scratchDir, "cover.jpg"), "y".repeat(500));
    await writeFile(path.join(scratchDir, "Game.iso"), "rom");

    const target = await resolveDownloadTarget(entryFor(scratchDir));

    expect(target?.filename).toBe("Game.iso");
  });

  it("honours a game.json `file` override that names a real file in the folder", async () => {
    await writeFile(path.join(scratchDir, "game.json"), JSON.stringify({ file: "Disc1.iso" }));
    await writeFile(path.join(scratchDir, "Disc1.iso"), "small");
    await writeFile(path.join(scratchDir, "Disc2.iso"), "much-larger-file");

    const target = await resolveDownloadTarget(entryFor(scratchDir));

    expect(target?.filename).toBe("Disc1.iso");
  });

  // A directory can't be streamed — createReadStream on one fails with EISDIR
  // and the download dies mid-response, so subdirectories must never be
  // selected as the file to serve.
  it("never picks a subdirectory when the folder contains only subdirectories", async () => {
    await mkdir(path.join(scratchDir, "Disc 1"));
    await mkdir(path.join(scratchDir, "Disc 2"));

    expect(await resolveDownloadTarget(entryFor(scratchDir))).toBeNull();
  });

  it("skips subdirectories in favour of a real file", async () => {
    await mkdir(path.join(scratchDir, "extras"));
    await writeFile(path.join(scratchDir, "extras", "bonus.bin"), "z".repeat(9999));
    await writeFile(path.join(scratchDir, "Game.iso"), "rom");

    const target = await resolveDownloadTarget(entryFor(scratchDir));

    expect(target?.filename).toBe("Game.iso");
  });

  it("refuses a game.json `file` override that names a subdirectory", async () => {
    await writeFile(path.join(scratchDir, "game.json"), JSON.stringify({ file: "Disc 1" }));
    await mkdir(path.join(scratchDir, "Disc 1"));
    await writeFile(path.join(scratchDir, "Game.iso"), "rom");

    const target = await resolveDownloadTarget(entryFor(scratchDir));

    expect(target?.filename).toBe("Game.iso");
  });

  it("returns null for an empty game folder", async () => {
    expect(await resolveDownloadTarget(entryFor(scratchDir))).toBeNull();
  });
});
