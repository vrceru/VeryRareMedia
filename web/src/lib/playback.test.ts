import { describe, expect, it } from "vitest";
import { findIntroWindow, TICKS_PER_SECOND, trickplayFrameAt, type TrickplayInfo } from "@/lib/playback";

function chapterAt(seconds: number, name?: string) {
  return { StartPositionTicks: seconds * TICKS_PER_SECOND, Name: name };
}

describe("findIntroWindow", () => {
  it("returns null when there are no chapters at all", () => {
    expect(findIntroWindow(undefined)).toBeNull();
    expect(findIntroWindow([])).toBeNull();
  });

  it("returns null when no chapter looks like an intro", () => {
    const chapters = [chapterAt(0, "Chapter 1"), chapterAt(120, "Chapter 2")];
    expect(findIntroWindow(chapters)).toBeNull();
  });

  it("recognizes common intro naming conventions, case-insensitively", () => {
    for (const name of ["Intro", "INTRO", "Opening", "OP"]) {
      const chapters = [chapterAt(0, name), chapterAt(90, "Episode")];
      expect(findIntroWindow(chapters)).toEqual({ startSeconds: 0, endSeconds: 90 });
    }
  });

  it("returns null for a matched intro chapter with no following chapter to bound it", () => {
    const chapters = [chapterAt(0, "Chapter 1"), chapterAt(60, "Intro")];
    expect(findIntroWindow(chapters)).toBeNull();
  });

  it("doesn't match an unrelated chapter that merely contains the substring", () => {
    // "Optional" contains "op" as a substring, not the word itself.
    const chapters = [chapterAt(0, "Optional Scene"), chapterAt(60, "Episode")];
    expect(findIntroWindow(chapters)).toBeNull();
  });
});

describe("trickplayFrameAt", () => {
  const info: TrickplayInfo = {
    itemId: "item-1",
    mediaSourceId: "source-1",
    width: 320,
    height: 180,
    tileWidth: 10,
    tileHeight: 10,
    thumbnailCount: 250, // 2.5 sheets of 100
    intervalMs: 10_000,
  };

  it("maps a timestamp to its grid position within the first sheet", () => {
    // 25s / 10s interval = thumbnail index 2 -> row 0, col 2 of sheet 0
    const frame = trickplayFrameAt(info, 25);
    expect(frame.tileUrl).toContain("/Videos/item-1/Trickplay/320/0.jpg");
    expect(frame.tileUrl).toContain("mediaSourceId=source-1");
    expect(frame.backgroundPositionX).toBe(-(2 * 320));
    expect(frame.backgroundPositionY).toBe(0);
  });

  it("wraps to a new row within the same sheet once a row of tiles is filled", () => {
    // thumbnail index 12 -> row 1, col 2, still sheet 0 (< 100)
    const frame = trickplayFrameAt(info, 120);
    expect(frame.tileUrl).toContain("Trickplay/320/0.jpg");
    expect(frame.backgroundPositionX).toBe(-(2 * 320));
    expect(frame.backgroundPositionY).toBe(-(1 * 180));
  });

  it("moves to the next sprite sheet once the tile grid is full", () => {
    // thumbnail index 100 is the first index of sheet 1
    const frame = trickplayFrameAt(info, 1000);
    expect(frame.tileUrl).toContain("Trickplay/320/1.jpg");
    expect(frame.backgroundPositionX).toBe(0);
    expect(frame.backgroundPositionY).toBe(0);
  });

  it("clamps to the last available thumbnail past the end of the video", () => {
    const atEnd = trickplayFrameAt(info, 100_000);
    const clamped = trickplayFrameAt(info, (info.thumbnailCount - 1) * (info.intervalMs / 1000));
    expect(atEnd).toEqual(clamped);
  });

  it("clamps to the first thumbnail for a negative timestamp", () => {
    expect(trickplayFrameAt(info, -5)).toEqual(trickplayFrameAt(info, 0));
  });
});
