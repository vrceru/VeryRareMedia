import { describe, expect, it } from "vitest";
import {
  emptyMusicQueue,
  removeUpcomingMusic,
  reorderUpcomingMusic,
  selectMusicQueueIndex,
  startMusicQueue,
  toggleMusicShuffle,
} from "./musicQueue";

describe("music queue", () => {
  const tracks = ["one", "two", "three", "four", "five", "six"];
  const start = (index = 0) => startMusicQueue(emptyMusicQueue<string>(), tracks, index, 0);

  it("keeps the current track and history when shuffling, then restores upcoming order", () => {
    const queue = reorderUpcomingMusic(start(1), [3, 2, 4, 5]);
    const shuffled = toggleMusicShuffle(queue, 0);
    expect(shuffled.index).toBe(1);
    expect(shuffled.selection).toBe(queue.selection);
    expect(shuffled.order.slice(0, 2)).toEqual([0, 1]);
    expect(shuffled.order).not.toEqual(queue.order);
    expect(new Set(shuffled.order)).toEqual(new Set(queue.order));
    expect(toggleMusicShuffle(shuffled, 0).order).toEqual(queue.order);
  });

  it("plays each entry once when starting shuffled from the middle of a list", () => {
    const queue = startMusicQueue(toggleMusicShuffle(start(), 0), tracks, 3, 0);
    expect(queue.index).toBe(0);
    expect(queue.order[0]).toBe(3);
    expect(queue.order).toHaveLength(tracks.length);
    expect(new Set(queue.order)).toEqual(new Set([0, 1, 2, 3, 4, 5]));
  });

  it("edits duplicate entries independently and does not restore removed entries", () => {
    const queue = startMusicQueue(emptyMusicQueue<string>(), ["one", "two", "one", "two"], 0, 0);
    const edited = removeUpcomingMusic(queue, 2);
    expect(edited.order).toEqual([0, 1, 2]);
    const shuffled = toggleMusicShuffle(edited, 0);
    expect(toggleMusicShuffle(shuffled, 0).order).toEqual([0, 1, 2]);
    const selected = selectMusicQueueIndex(edited, 2);
    expect(selected.index).toBe(2);
    expect(selected.selection).toBe(edited.selection + 1);
  });

  it("reorders only upcoming entries and rejects stale or duplicate entries", () => {
    const queue = start(1);
    const reordered = reorderUpcomingMusic(queue, [5, 2, 3, 4]);
    expect(reordered.order).toEqual([0, 1, 5, 2, 3, 4]);
    expect(reordered.index).toBe(queue.index);
    expect(reordered.selection).toBe(queue.selection);
    expect(reorderUpcomingMusic(queue, [0, 2, 3, 4])).toBe(queue);
    expect(reorderUpcomingMusic(queue, [2, 2, 3, 4])).toBe(queue);
  });

  it("preserves the order sent by a listen party and clamps invalid selections", () => {
    const queue = startMusicQueue(toggleMusicShuffle(start(), 0), tracks, 999, 0, true);
    expect(queue.order).toEqual([0, 1, 2, 3, 4, 5]);
    expect(queue.index).toBe(5);
    expect(selectMusicQueueIndex(queue, 6)).toBe(queue);
    expect(startMusicQueue(queue, tracks, Number.NaN, 0).index).toBe(0);
  });
});
