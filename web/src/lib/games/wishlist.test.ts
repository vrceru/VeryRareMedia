import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addToWishlist, getWishlist, isWishlisted, removeFromWishlist } from "@/lib/games/wishlist";

// Real disk I/O against a scratch temp directory rather than mocked fs — this
// module's entire job is writing real files, unlike igdb.ts/coverArt.ts
// which only need fetch mocked.
describe("wishlist storage", () => {
  const originalPath = process.env.WISHLIST_DATA_PATH;
  let scratchDir: string;

  beforeEach(async () => {
    scratchDir = await mkdtemp(path.join(tmpdir(), "vrm-wishlist-test-"));
    process.env.WISHLIST_DATA_PATH = scratchDir;
  });

  afterEach(async () => {
    process.env.WISHLIST_DATA_PATH = originalPath;
    await rm(scratchDir, { recursive: true, force: true });
  });

  it("returns an empty list when no file exists yet", async () => {
    expect(await getWishlist("user-1")).toEqual([]);
    expect(await isWishlisted("user-1", "game-1")).toBe(false);
  });

  it("adds a game to the wishlist and reads it back", async () => {
    await addToWishlist("user-1", "game-1");
    expect(await getWishlist("user-1")).toEqual(["game-1"]);
    expect(await isWishlisted("user-1", "game-1")).toBe(true);
  });

  it("does not duplicate an id already on the wishlist", async () => {
    await addToWishlist("user-1", "game-1");
    await addToWishlist("user-1", "game-1");
    expect(await getWishlist("user-1")).toEqual(["game-1"]);
  });

  it("removes only the targeted id", async () => {
    await addToWishlist("user-1", "game-1");
    await addToWishlist("user-1", "game-2");
    await removeFromWishlist("user-1", "game-1");
    expect(await getWishlist("user-1")).toEqual(["game-2"]);
  });

  it("keeps wishlists for different accounts independent", async () => {
    await addToWishlist("user-1", "game-1");
    await addToWishlist("user-2", "game-2");
    expect(await getWishlist("user-1")).toEqual(["game-1"]);
    expect(await getWishlist("user-2")).toEqual(["game-2"]);
  });

  it("sanitizes the account id used as a filename", async () => {
    await addToWishlist("../../evil", "game-1");
    // Should have landed inside scratchDir, sanitized, not escaped it.
    expect(await getWishlist("../../evil")).toEqual(["game-1"]);
    expect(await getWishlist("evil")).toEqual(["game-1"]);
  });
});
