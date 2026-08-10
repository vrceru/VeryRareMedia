import { describe, expect, it } from "vitest";
import { findIntroWindow, TICKS_PER_SECOND } from "@/lib/playback";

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
