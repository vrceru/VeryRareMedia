// Track titles pulled from Jellyfin/library metadata often carry a
// release-type suffix ("- EP", "(Single)", "(Deluxe Edition)") that isn't
// part of the actual song title. Lyrics databases index by the bare title,
// so removing this noise helps match the Genius song reliably.
const RELEASE_SUFFIX = /\s*[-–—([]\s*(?:EP|Single|Album|Deluxe(?:\s+Edition)?|Remaster(?:ed)?(?:\s+\d{4})?|Radio Edit|Explicit|Clean)\s*[)\]]?\s*$/i;

export function cleanTitle(title: string): string {
  let cleaned = title;
  let previous: string;

  do {
    previous = cleaned;
    cleaned = cleaned.replace(RELEASE_SUFFIX, "").replace(/\s*[([](?:feat(?:uring)?\.?|ft\.?)\s+[^)\]]+[)\]]\s*$/iu, "").trim();
  } while (cleaned !== previous);

  return cleaned.length > 0 ? cleaned : title;
}

export function lookupMetadata(rawTitle: string, rawArtist: string) {
  const numbered = /^\s*\d{1,3}\s*[-–—]\s*/u;
  const fromFilename = numbered.test(rawTitle);
  let title = rawTitle.replace(numbered, "").trim();
  let artist = rawArtist.split(";")[0].trim();
  const parts = title.split(/\s+[-–—]\s+/u);
  if (parts.length > 1 && (parts[0].toLowerCase() === artist.toLowerCase() || (!artist && fromFilename))) {
    artist ||= parts[0];
    title = parts.slice(1).join(" - ");
  }
  title = title.replace(/\s*[(\[]official\s+(?:music\s+video|audio|video|visualizer)[)\]]/giu, "")
    .replace(/\s+(?:feat\.|ft\.)\s+[^()[\]]+$/iu, "");
  return { title: cleanTitle(title.trim() || rawTitle), artist };
}
