import { parseDocument } from "yaml";
import type { SyncedLine, TimedWord } from "./estimateSync";

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function seconds(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value / 1000
    : undefined;
}

function readWords(value: unknown, text: string, lineStart: number): TimedWord[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const words: TimedWord[] = [];
  let previousStart = lineStart;
  for (const item of value) {
    const word = record(item);
    const time = seconds(word?.start_ms);
    const end = seconds(word?.end_ms);
    if (typeof word?.text !== "string" || !word.text || time === undefined || time < previousStart ||
        (word.end_ms !== undefined && (end === undefined || end < time))) return undefined;
    words.push(end === undefined ? { time, text: word.text } : { time, end, text: word.text });
    previousStart = time;
  }
  return words.map((word) => word.text).join("") === text ? words : undefined;
}

export function readWordSyncedLyrics(lyricsfile: string): SyncedLine[] | null {
  if (lyricsfile.length > 128_000) return null;
  try {
    const document = parseDocument(lyricsfile);
    if (document.errors.length > 0 || document.warnings.length > 0) return null;
    const data = record(document.toJS({ maxAliasCount: 0 }));
    if (data?.version !== "1.0" || !Array.isArray(data.lines)) return null;

    const lines: SyncedLine[] = [];
    for (const item of data.lines) {
      const line = record(item);
      const time = seconds(line?.start_ms);
      if (typeof line?.text !== "string" || time === undefined) return null;
      const words = readWords(line.words, line.text, time);
      lines.push(words ? { time, text: line.text, words } : { time, text: line.text });
    }
    return lines.some((line) => line.words) ? lines.sort((a, b) => a.time - b.time) : null;
  } catch {
    return null;
  }
}
