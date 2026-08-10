import { describe, expect, it } from "vitest";
import { contentDispositionFor, parseRange } from "@/lib/games/range";

const SIZE = 1000;

describe("parseRange", () => {
  it("returns null when there's no Range header", () => {
    expect(parseRange(null, SIZE)).toBeNull();
  });

  it("parses a standard bytes=start-end range", () => {
    expect(parseRange("bytes=0-99", SIZE)).toEqual({ start: 0, end: 99 });
  });

  it("parses an open-ended bytes=start- range to the end of the file", () => {
    expect(parseRange("bytes=500-", SIZE)).toEqual({ start: 500, end: 999 });
  });

  it("parses a suffix bytes=-N range as the last N bytes", () => {
    expect(parseRange("bytes=-100", SIZE)).toEqual({ start: 900, end: 999 });
  });

  it("clamps an end past the file size down to the last byte", () => {
    expect(parseRange("bytes=0-99999", SIZE)).toEqual({ start: 0, end: 999 });
  });

  it("rejects a start beyond the file size", () => {
    expect(parseRange("bytes=1000-", SIZE)).toBe("unsatisfiable");
  });

  it("rejects a range where start > end", () => {
    expect(parseRange("bytes=500-100", SIZE)).toBe("unsatisfiable");
  });

  it("treats a malformed header as no range at all", () => {
    expect(parseRange("not-a-range", SIZE)).toBeNull();
    expect(parseRange("bytes=", SIZE)).toBeNull();
  });

  it("does not support multi-range requests (falls through to full response)", () => {
    expect(parseRange("bytes=0-99,200-299", SIZE)).toBeNull();
  });
});

describe("contentDispositionFor", () => {
  it("produces a plain ASCII filename unchanged", () => {
    const result = contentDispositionFor("Super Game.iso");
    expect(result).toContain('filename="Super Game.iso"');
    expect(result).toContain("filename*=UTF-8''Super%20Game.iso");
  });

  it("keeps the real file extension even with unusual title characters", () => {
    const result = contentDispositionFor('Weird "Title"?.iso');
    expect(result).toMatch(/filename="[^"]*\.iso"/);
    expect(result).not.toContain('\\"Title\\"');
  });

  it("strips characters unsafe for a quoted-string header value", () => {
    const result = contentDispositionFor('Bad"Name\\Here.rom');
    const asciiMatch = /filename="([^"]*)"/.exec(result);
    expect(asciiMatch?.[1]).not.toMatch(/["\\]/);
  });

  it("includes an RFC 5987 extended form for non-ASCII titles", () => {
    const result = contentDispositionFor("Pokémon.nes");
    expect(result).toContain("filename*=UTF-8''");
    expect(result).toContain(encodeURIComponent("Pokémon.nes"));
  });

  it("falls back to a generic ASCII name when the title is entirely non-ASCII", () => {
    const result = contentDispositionFor("日本語.iso");
    expect(result).toContain('filename="game.iso"');
  });
});
