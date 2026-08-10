// Track titles pulled from Jellyfin/library metadata often carry a
// release-type suffix ("- EP", "(Single)", "(Deluxe Edition)") that isn't
// part of the actual song title. Lyrics databases index by the bare title,
// so this noise is a common cause of otherwise-real matches being missed —
// particularly LRCLIB's exact-match lookup, which is stricter than Genius's
// fuzzy search.
const RELEASE_SUFFIX = /\s*[-–—([]\s*(?:EP|Single|Album|Deluxe(?:\s+Edition)?|Remaster(?:ed)?(?:\s+\d{4})?|Radio Edit|Explicit|Clean)\s*[)\]]?\s*$/i;

export function cleanTitle(title: string): string {
  let cleaned = title;
  let previous: string;

  do {
    previous = cleaned;
    cleaned = cleaned.replace(RELEASE_SUFFIX, "").trim();
  } while (cleaned !== previous);

  return cleaned.length > 0 ? cleaned : title;
}
