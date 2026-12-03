export interface TimedWord {
  time: number;
  end?: number;
  text: string;
}

export interface SyncedLine {
  time: number;
  text: string;
  words?: TimedWord[];
}

export type LyricsResponse = { instrumental: true } | {
  synced: SyncedLine[];
  precision: "synced" | "estimated";
};

// Genius lyrics lack per-line timing. This spreads the lines evenly across the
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

  // durationSeconds arrives from a query string via Number(), so it can be
  // Infinity as easily as a real length — and Infinity here poisons every
  // timestamp (0 * Infinity is NaN, the rest are Infinity), leaving the
  // scrolling display stuck on a line it can never advance past.
  const usableDuration =
    durationSeconds !== undefined && Number.isFinite(durationSeconds) && durationSeconds > 0
      ? durationSeconds
      : null;

  const totalSeconds = usableDuration ?? lines.length * DEFAULT_SECONDS_PER_LINE;
  const perLine = totalSeconds / lines.length;

  return lines.map((text, index) => ({ time: index * perLine, text }));
}
