import { afterEach, describe, expect, it, vi } from "vitest";
import { getLrclibLyrics } from "./lrclib";

import { lookupMetadata } from "./cleanTitle";

describe("library lookup metadata", () => {
  it("recovers a title and artist from a numbered filename", () => {
    expect(lookupMetadata("02 - Destroy Lonely - SDP (Official Music Video)", "")).toEqual({
      title: "SDP", artist: "Destroy Lonely",
    });
  });
  it("removes duplicate artist credits and upload labels", () => {
    expect(lookupMetadata("LUCKI - WHITE HOUSE (Official Audio) (feat. Babyface Ray)", "Lucki")).toEqual({
      title: "WHITE HOUSE", artist: "Lucki",
    });
  });
});

describe("LRCLIB timed lyrics", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("prefers real timestamps for the correct recording over a cover or a plain match", async () => {
    const song = { trackName: "Example", artistName: "Singer", duration: 180 };
    const timed = "[00:09.500]Second line\n[00:02.25]First line";
    const fetchLyrics = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json([
        { ...song, artistName: "Cover artist", syncedLyrics: timed },
        { ...song, duration: 210, syncedLyrics: timed },
        { ...song, plainLyrics: "Plain match" },
        { ...song, syncedLyrics: timed },
      ]));
    vi.stubGlobal("fetch", fetchLyrics);

    await expect(getLrclibLyrics("Example", "Singer", 180)).resolves.toEqual({
      synced: [{ time: 2.25, text: "First line" }, { time: 9.5, text: "Second line" }],
      plain: null,
    });
  });
  it("recovers a featured credit using a broader query while excluding covers", async () => {
    const song = { trackName: "Example (Single)", duration: 180, syncedLyrics: null };
    const lookup = vi.fn()
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([
        { ...song, artistName: "Cover artist", plainLyrics: "Wrong words" },
        { ...song, artistName: "Singer", plainLyrics: "Correct words" },
      ]));
    vi.stubGlobal("fetch", lookup);
    await expect(getLrclibLyrics("Example", "Singer feat. Guest")).resolves.toEqual({
      synced: null, plain: "Correct words",
    });
    expect(new URL(lookup.mock.calls[1][0]).searchParams.get("q")).toBe("Example Singer");
  });
});
