// Byte-range parsing (RFC 7233 §2.1) for the game-download route. This is
// the first place in the app that streams a local file rather than
// proxying an upstream HTTP response, so there's no server to delegate
// range handling to — it has to be done by hand.

import path from "node:path";

export interface ByteRange {
  start: number;
  end: number;
}

const RANGE_PATTERN = /^bytes=(\d*)-(\d*)$/;

// Returns null for "no range requested" (serve the whole file), a ByteRange
// for a valid range, or "unsatisfiable" for a malformed/out-of-bounds one
// (the caller should respond 416). Multi-range (bytes=0-99,200-299) is
// intentionally unsupported — real download clients only ever ask for a
// single range to resume a transfer.
export function parseRange(header: string | null, size: number): ByteRange | null | "unsatisfiable" {
  if (!header) return null;

  const match = RANGE_PATTERN.exec(header.trim());
  if (!match) return null;

  const [, startStr, endStr] = match;
  if (startStr === "" && endStr === "") return null;

  let start: number;
  let end: number;

  if (startStr === "") {
    // Suffix form: bytes=-500 means "the last 500 bytes".
    const suffixLength = Number(endStr);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return "unsatisfiable";
    start = Math.max(0, size - suffixLength);
    end = size - 1;
  } else {
    start = Number(startStr);
    end = endStr === "" ? size - 1 : Number(endStr);
  }

  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > end) {
    return "unsatisfiable";
  }
  if (start >= size) return "unsatisfiable";

  return { start, end: Math.min(end, size - 1) };
}

// Builds a Content-Disposition header value that triggers a real download
// with a working filename in every modern client. The ASCII `filename`
// parameter is the RFC 6266 quoted-string fallback (control chars, quotes,
// and backslashes are stripped rather than escaped — simpler and just as
// safe); `filename*` is the RFC 5987 extended form for non-ASCII titles,
// included in addition to (not instead of) the fallback per RFC 6266's own
// examples. The extension always comes from the real on-disk filename, never
// from a title string, so the downloaded file keeps a working extension even
// if metadata is garbage.
export function contentDispositionFor(rawFilename: string): string {
  const ext = path.extname(rawFilename);
  const base = rawFilename.slice(0, rawFilename.length - ext.length);

  const asciiBase =
    base
      .replace(/[^\x20-\x7E]/g, "")
      .replace(/["\\]/g, "")
      .replace(/[/<>:|?*]/g, "_")
      .trim()
      .slice(0, 150) || "game";
  const asciiFilename = `${asciiBase}${ext}`;

  const utf8Filename = `${base}${ext}`;
  const encoded = encodeURIComponent(utf8Filename).replace(
    /['()*!]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );

  return `attachment; filename="${asciiFilename}"; filename*=UTF-8''${encoded}`;
}
