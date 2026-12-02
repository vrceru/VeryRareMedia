import { afterEach, describe, expect, it, vi } from "vitest";
import { getLyrics, LyricsUnavailableError } from "./genius";

function song(title: string, artist: string, url: string) {
  return { result: { title, primary_artist: { name: artist }, url } };
}

describe("Genius lyrics", () => {
  const url = "https://genius.com/Example-song-lyrics";

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("reports a provider failure when Genius blocks the lyrics page", async () => {
    vi.stubEnv("GENIUS_ACCESS_TOKEN", "test-token");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ response: { hits: [song("Song", "Example", url)] } }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getLyrics("Song", "Example")).rejects.toBeInstanceOf(LyricsUnavailableError);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      headers: { Authorization: "Bearer test-token" },
      redirect: "manual",
    });
    expect(fetchMock.mock.calls[1][1]).not.toHaveProperty("headers");
  });

  it("skips unrelated songs and untrusted URLs before fetching the match", async () => {
    vi.stubEnv("GENIUS_ACCESS_TOKEN", "test-token");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json({ response: { hits: [
        song("Chanson", "Other artist", "https://genius.com/Other-song-lyrics"),
        song("Chanson", "Beyoncé", "https://example.org/lyrics"),
        song("Chanson", "Beyoncé", url),
      ] } }))
      .mockResolvedValueOnce(new Response(
        '<div data-lyrics-container="true"><span data-exclude-from-selection="true">Heading</span>First line<br>Lyrics is part of this line</div>'
      ));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getLyrics("Chanson", "Beyonce")).resolves.toEqual({
      lyrics: "First line\nLyrics is part of this line",
      geniusUrl: url,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("distinguishes a rejected token from a search with no match", async () => {
    vi.stubEnv("GENIUS_ACCESS_TOKEN", "test-token");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(Response.json({ response: { hits: [song("A cover", "Another artist", url)] } }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(getLyrics("Song", "Example")).rejects.toBeInstanceOf(LyricsUnavailableError);
    await expect(getLyrics("Song", "Example")).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
