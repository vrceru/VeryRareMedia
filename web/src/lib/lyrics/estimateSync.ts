import type { SyncedLine } from "@/lib/lyrics/lrclib";

// Fallback for tracks with no real per-line timing anywhere (LRCLIB has none,
// only Genius's full-text lyrics exist). Spreads lines evenly across the
// track's duration so the scrolling display still works for every song —
// callers must label this "estimated", never present it as real sync, since
// it has no relationship to where the words actually fall in the recording.
const DEFAULT_SECONDS_PER_LINE = 3.5;

export function estimateSyncedLines(plainText: string, durationSeconds?: number): SyncedLine[] {
  const lines = plainText
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) return [];

  const totalSeconds =
    durationSeconds && durationSeconds > 0 ? durationSeconds : lines.length * DEFAULT_SECONDS_PER_LINE;
  const perLine = totalSeconds / lines.length;

  return lines.map((text, index) => ({ time: index * perLine, text }));
}
