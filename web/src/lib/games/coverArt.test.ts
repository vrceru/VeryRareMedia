import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoverArtUnavailableError, getCoverArtUrl } from "@/lib/games/coverArt";

let titleCounter = 0;
function freshTitle(): string {
  titleCounter += 1;
  return `Test Game ${titleCounter}`;
}

function searchResponse(hits: { id: number; name: string }[]) {
  return new Response(JSON.stringify({ success: true, data: hits }), { status: 200 });
}

function gridsResponse(grids: { url: string; score: number }[]) {
  return new Response(JSON.stringify({ success: true, data: grids }), { status: 200 });
}

describe("getCoverArtUrl", () => {
  const originalKey = process.env.STEAMGRIDDB_API_KEY;

  beforeEach(() => {
    process.env.STEAMGRIDDB_API_KEY = "test-key";
  });

  afterEach(() => {
    process.env.STEAMGRIDDB_API_KEY = originalKey;
    vi.unstubAllGlobals();
  });

  it("throws CoverArtUnavailableError when no API key is configured", async () => {
    delete process.env.STEAMGRIDDB_API_KEY;
    await expect(getCoverArtUrl(freshTitle())).rejects.toBeInstanceOf(CoverArtUnavailableError);
  });

  it("resolves a grid URL for a matching search result", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/search/autocomplete/")) {
        return searchResponse([{ id: 42, name: "Test Game" }]);
      }
      return gridsResponse([{ url: "https://cdn.example/cover.png", score: 1 }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const url = await getCoverArtUrl(freshTitle());
    expect(url).toBe("https://cdn.example/cover.png");
  });

  it("returns null when the search has no hits", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => searchResponse([])));

    const url = await getCoverArtUrl(freshTitle());
    expect(url).toBeNull();
  });

  it("picks the highest-scored grid when multiple are returned", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/search/autocomplete/")) {
        return searchResponse([{ id: 1, name: "Test Game" }]);
      }
      return gridsResponse([
        { url: "https://cdn.example/low.png", score: 1 },
        { url: "https://cdn.example/high.png", score: 99 },
      ]);
    });
    vi.stubGlobal("fetch", fetchMock);

    expect(await getCoverArtUrl(freshTitle())).toBe("https://cdn.example/high.png");
  });

  it("caches a resolved result so a repeat lookup doesn't refetch", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/search/autocomplete/")) {
        return searchResponse([{ id: 1, name: "Test Game" }]);
      }
      return gridsResponse([{ url: "https://cdn.example/cover.png", score: 1 }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const title = freshTitle();
    await getCoverArtUrl(title);
    const callsAfterFirst = fetchMock.mock.calls.length;

    await getCoverArtUrl(title);
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst);
  });

  it("collapses concurrent lookups for the same uncached title into one underlying fetch", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/search/autocomplete/")) {
        return searchResponse([{ id: 1, name: "Test Game" }]);
      }
      return gridsResponse([{ url: "https://cdn.example/cover.png", score: 1 }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const title = freshTitle();
    const [first, second] = await Promise.all([getCoverArtUrl(title), getCoverArtUrl(title)]);

    expect(first).toBe("https://cdn.example/cover.png");
    expect(second).toBe("https://cdn.example/cover.png");
    // One search + one grids call, not two of each.
    expect(fetchMock.mock.calls.length).toBe(2);
  });
});
