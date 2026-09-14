import { describe, expect, it } from "vitest";
import { estimateSyncedLines } from "@/lib/lyrics/estimateSync";

const THREE_LINES = "first\nsecond\nthird";

describe("estimateSyncedLines", () => {
  it("returns nothing for empty or whitespace-only lyrics", () => {
    expect(estimateSyncedLines("")).toEqual([]);
    expect(estimateSyncedLines("   \n\n  ")).toEqual([]);
  });

  it("drops blank lines and trims each kept line", () => {
    const lines = estimateSyncedLines("  first  \n\n  second  ");
    expect(lines.map((line) => line.text)).toEqual(["first", "second"]);
  });

  it("spreads lines evenly across a known duration, starting at zero", () => {
    const lines = estimateSyncedLines(THREE_LINES, 30);

    expect(lines.map((line) => line.time)).toEqual([0, 10, 20]);
  });

  it("falls back to a fixed per-line pace when no duration is known", () => {
    const lines = estimateSyncedLines(THREE_LINES);

    expect(lines[0].time).toBe(0);
    expect(lines[1].time).toBeGreaterThan(0);
    expect(lines[2].time).toBeGreaterThan(lines[1].time);
  });

  // `duration` reaches this from a query string via Number(), so it can be
  // Infinity or NaN. Infinity would make every timestamp Infinity — except
  // the first, where 0 * Infinity is NaN — and the scrolling display would
  // never advance off a line it can't compare.
  it("ignores a non-finite duration rather than emitting NaN/Infinity timings", () => {
    for (const duration of [Number.POSITIVE_INFINITY, Number.NaN, -5]) {
      const lines = estimateSyncedLines(THREE_LINES, duration);

      expect(lines).toHaveLength(3);
      for (const line of lines) {
        expect(Number.isFinite(line.time)).toBe(true);
      }
      expect(lines[0].time).toBe(0);
    }
  });
});
