import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getIgdbGameData, IgdbUnavailableError } from "@/lib/games/igdb";

let titleCounter = 0;
function freshTitle(): string {
  titleCounter += 1;
  return `Test Game ${titleCounter}`;
}

function tokenResponse(token = "test-token", expiresIn = 5_184_000) {
  return new Response(JSON.stringify({ access_token: token, expires_in: expiresIn }), { status: 200 });
}

function gamesResponse(results: Record<string, unknown>[]) {
  return new Response(JSON.stringify(results), { status: 200 });
}

describe("getIgdbGameData", () => {
  const originalId = process.env.IGDB_CLIENT_ID;
  const originalSecret = process.env.IGDB_CLIENT_SECRET;

  beforeEach(() => {
    process.env.IGDB_CLIENT_ID = "test-client-id";
    process.env.IGDB_CLIENT_SECRET = "test-client-secret";
    // The token cache lives on globalThis (see igdb.ts) so it survives across
    // test cases in the same process — clear it so each test's token-call
    // assertions aren't polluted by a previous test's cached token.
    delete (globalThis as { __vrmIgdbTokenCache?: unknown }).__vrmIgdbTokenCache;
  });

  afterEach(() => {
    process.env.IGDB_CLIENT_ID = originalId;
    process.env.IGDB_CLIENT_SECRET = originalSecret;
    vi.unstubAllGlobals();
  });

  it("throws IgdbUnavailableError when not configured", async () => {
    delete process.env.IGDB_CLIENT_ID;
    delete process.env.IGDB_CLIENT_SECRET;
    await expect(getIgdbGameData(freshTitle(), "PS2")).rejects.toBeInstanceOf(IgdbUnavailableError);
  });

  it("maps a matching search result's fields", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("id.twitch.tv")) return tokenResponse();
      return gamesResponse([
        {
          name: "Test Game",
          summary: "A test summary.",
          first_release_date: 1000000000,
          genres: [{ name: "Action" }],
          involved_companies: [
            { company: { name: "Dev Studio" }, developer: true, publisher: false },
            { company: { name: "Pub Co" }, developer: false, publisher: true },
          ],
          screenshots: [{ image_id: "shot1" }, { image_id: "shot2" }],
          videos: [{ video_id: "abc123", name: "Launch Trailer" }],
          age_ratings: [{ category: 1, rating: 10 }],
          aggregated_rating: 87.6,
          similar_games: [{ name: "Other Game", cover: { image_id: "cover1" } }],
          language_supports: [{ language: { name: "English" } }],
        },
      ]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getIgdbGameData(freshTitle(), "PS2");

    expect(data).not.toBeNull();
    expect(data?.summary).toBe("A test summary.");
    expect(data?.developers).toEqual(["Dev Studio"]);
    expect(data?.publishers).toEqual(["Pub Co"]);
    expect(data?.screenshotUrls).toEqual([
      "https://images.igdb.com/igdb/image/upload/t_screenshot_huge/shot1.jpg",
      "https://images.igdb.com/igdb/image/upload/t_screenshot_huge/shot2.jpg",
    ]);
    expect(data?.trailerYoutubeId).toBe("abc123");
    expect(data?.aggregatedRating).toBe(88);
    expect(data?.ageRatings).toEqual([{ organization: "ESRB", label: "Teen" }]);
    expect(data?.languages).toEqual(["English"]);
    expect(data?.similarGames).toEqual([
      { name: "Other Game", coverUrl: "https://images.igdb.com/igdb/image/upload/t_cover_big/cover1.jpg" },
    ]);
  });

  it("prefers a video actually labeled as a trailer over gameplay/other footage", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("id.twitch.tv")) return tokenResponse();
      return gamesResponse([
        {
          name: "Test Game",
          videos: [
            { video_id: "gameplay1", name: "Gameplay Walkthrough" },
            { video_id: "trailer1", name: "Official Announce Trailer" },
            { video_id: "gameplay2", name: "Developer Diary" },
          ],
        },
      ]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getIgdbGameData(freshTitle(), "PS2");
    expect(data?.trailerYoutubeId).toBe("trailer1");
  });

  it("falls back to the first video when none are labeled as a trailer", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("id.twitch.tv")) return tokenResponse();
      return gamesResponse([
        {
          name: "Test Game",
          videos: [
            { video_id: "gameplay1", name: "Gameplay Walkthrough" },
            { video_id: "gameplay2", name: "Developer Diary" },
          ],
        },
      ]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getIgdbGameData(freshTitle(), "PS2");
    expect(data?.trailerYoutubeId).toBe("gameplay1");
  });

  it("strips a ROM-style region/revision tag before searching, so it doesn't sink an otherwise exact match", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes("id.twitch.tv")) return tokenResponse();
      expect(init?.body).not.toContain("(USA)");
      expect(init?.body).toContain("Some Game - Black Edition");
      return gamesResponse([{ name: "Some Game - Black Edition", summary: "S" }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const data = await getIgdbGameData("Some Game - Black Edition (USA)", "PS2");
    expect(data?.summary).toBe("S");
  });

  it("returns null when the search has no hits", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("id.twitch.tv")) return tokenResponse();
      return gamesResponse([]);
    });
    vi.stubGlobal("fetch", fetchMock);

    expect(await getIgdbGameData(freshTitle(), "PS2")).toBeNull();
  });

  it("caches a resolved result so a repeat lookup doesn't refetch", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("id.twitch.tv")) return tokenResponse();
      return gamesResponse([{ name: "Test Game", summary: "S" }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const title = freshTitle();
    await getIgdbGameData(title, "PS2");
    const callsAfterFirst = fetchMock.mock.calls.length;

    await getIgdbGameData(title, "PS2");
    expect(fetchMock.mock.calls.length).toBe(callsAfterFirst);
  });

  it("collapses concurrent lookups for the same uncached title into one underlying query", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("id.twitch.tv")) return tokenResponse();
      return gamesResponse([{ name: "Test Game", summary: "S" }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    const title = freshTitle();
    const [first, second] = await Promise.all([getIgdbGameData(title, "PS2"), getIgdbGameData(title, "PS2")]);

    expect(first?.summary).toBe("S");
    expect(second?.summary).toBe("S");
    // One token call + one games query, not two of each.
    const gamesCalls = fetchMock.mock.calls.filter(([url]) => (url as string).includes("api.igdb.com"));
    expect(gamesCalls.length).toBe(1);
  });

  it("reuses a cached app access token across separate lookups", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("id.twitch.tv")) return tokenResponse();
      return gamesResponse([{ name: "Test Game", summary: "S" }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    await getIgdbGameData(freshTitle(), "PS2");
    await getIgdbGameData(freshTitle(), "PS2");

    const tokenCalls = fetchMock.mock.calls.filter(([url]) => (url as string).includes("id.twitch.tv"));
    expect(tokenCalls.length).toBe(1);
  });

  it("refreshes the app access token once it has expired", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("id.twitch.tv")) return tokenResponse("test-token", -1);
      return gamesResponse([{ name: "Test Game", summary: "S" }]);
    });
    vi.stubGlobal("fetch", fetchMock);

    await getIgdbGameData(freshTitle(), "PS2");
    await getIgdbGameData(freshTitle(), "PS2");

    const tokenCalls = fetchMock.mock.calls.filter(([url]) => (url as string).includes("id.twitch.tv"));
    expect(tokenCalls.length).toBe(2);
  });
});
