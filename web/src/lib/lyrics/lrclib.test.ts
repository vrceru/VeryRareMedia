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
  const recording = { trackName: "Example", artistName: "Singer", duration: 180 };
  const lyricsfile = `
version: "1.0"
lines:
  - text: "Wait here"
    start_ms: 1200
    words:
      - text: "Wait "
        start_ms: 1200
        end_ms: 1900
      - text: "here"
        start_ms: 2100
  - text: "One more line"
    start_ms: 8000
`;

  it("keeps real word times and whitespace and retains ordinary timed lines in the same track", async () => {
    const lookup = vi.fn().mockResolvedValueOnce(Response.json({
      ...recording, hasWordSync: true, lyricsfile, syncedLyrics: "[00:01.200]Wait here",
    }));
    vi.stubGlobal("fetch", lookup);
    await expect(getLrclibLyrics("Example", "Singer", 180)).resolves.toEqual({
      plain: null,
      synced: [
        { time: 1.2, text: "Wait here", words: [{ time: 1.2, end: 1.9, text: "Wait " }, { time: 2.1, text: "here" }] },
        { time: 8, text: "One more line" },
      ],
    });
  });

  it("falls back to line timing for unsupported versions or invalid word timing", async () => {
    const lookup = vi.fn()
      .mockResolvedValueOnce(Response.json({
        ...recording, hasWordSync: true, lyricsfile: lyricsfile.replace("1.0", "2.0"),
        syncedLyrics: "[00:01.200]Wait here",
      }))
      .mockResolvedValueOnce(Response.json({
        ...recording, hasWordSync: true, lyricsfile: lyricsfile.replace("2100", "1100"),
        syncedLyrics: "[00:01.200]Wait here",
      }));
    vi.stubGlobal("fetch", lookup);
    const expected = { plain: null, synced: [{ time: 1.2, text: "Wait here" }] };
    await expect(getLrclibLyrics("Example", "Singer", 180)).resolves.toEqual(expected);
    await expect(getLrclibLyrics("Example", "Singer", 180)).resolves.toEqual(expected);
  });

  it("identifies a confirmed instrumental recording without looking for unrelated lyrics", async () => {
    const lookup = vi.fn().mockResolvedValueOnce(Response.json({ ...recording, instrumental: true }));
    vi.stubGlobal("fetch", lookup);
    await expect(getLrclibLyrics("Example", "Singer", 180)).resolves.toEqual({
      plain: null, synced: null, instrumental: true,
    });
    expect(lookup).toHaveBeenCalledOnce();
  });

  it("does not label a song instrumental from a different-length version or an ambiguous search", async () => {
    const instrumental = { ...recording, duration: 192, instrumental: true };
    const lookup = vi.fn()
      .mockResolvedValueOnce(Response.json(instrumental))
      .mockResolvedValueOnce(Response.json([instrumental]))
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json([instrumental]))
      .mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal("fetch", lookup);
    await expect(getLrclibLyrics("Example", "Singer", 180)).resolves.toBeNull();
    await expect(getLrclibLyrics("Example", "Singer")).resolves.toBeNull();
  });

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
