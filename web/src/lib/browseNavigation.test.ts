import { describe, expect, it } from "vitest";
import { browseBackTarget } from "./browseNavigation";

const origin = "https://media.example.test";

describe("browse back navigation", () => {
  it("uses browser history for a previous app page, including a different view of the same library", () => {
    expect(browseBackTarget(new URL("/home/music/album/123", origin), `${origin}/home/music/library?mode=liked`)).toBeNull();
    expect(browseBackTarget(new URL("/home/music/library?mode=liked", origin), `${origin}/home/music/library?mode=albums`)).toBeNull();
  });

  it("returns directly opened detail pages to their browsing section", () => {
    expect(browseBackTarget(new URL("/home/music/album/123", origin))).toBe("/home/music");
    expect(browseBackTarget(new URL("/home/games/game/123", origin))).toBe("/home/games");
    expect(browseBackTarget(new URL("/home/library/123", origin))).toBe("/home");
  });

  it("keeps users inside the app when history leads outside it or repeats the current page", () => {
    const current = new URL("/home/music/album/123", origin);
    expect(browseBackTarget(current, "https://elsewhere.example.test/home")).toBe("/home/music");
    expect(browseBackTarget(current, `${origin}/signin`)).toBe("/home/music");
    expect(browseBackTarget(current, current.href)).toBe("/home/music");
  });
});
