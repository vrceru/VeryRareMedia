// Shared between the stream proxy route and the playback negotiation route, so
// both agree on where proxied media lives and on never letting a token through.

export const PROXY_PREFIX = "/api/jellyfin/stream";

// Jellyfin will happily accept an access token in the query string, and puts one
// there itself in the URLs it hands back. Anything reaching the browser must be
// scrubbed of them — the proxy re-attaches the real token as a header instead.
const TOKEN_PARAMS = ["api_key", "ApiKey", "X-Emby-Token"];

export function stripTokenParams(search: URLSearchParams): void {
  for (const name of TOKEN_PARAMS) {
    search.delete(name);
  }
}

/** Turns a Jellyfin-relative media path into a same-origin, token-free proxy URL. */
export function proxiedStreamUrl(path: string): string {
  const [rawPath, rawQuery = ""] = path.split("?");
  const search = new URLSearchParams(rawQuery);
  stripTokenParams(search);

  const query = search.toString();
  const prefixed = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;

  return `${PROXY_PREFIX}${prefixed}${query ? `?${query}` : ""}`;
}

const PLAYLIST_CONTENT_TYPES = ["mpegurl", "vnd.apple.mpegurl"];

export function isPlaylistContentType(contentType: string): boolean {
  return PLAYLIST_CONTENT_TYPES.some((type) => contentType.toLowerCase().includes(type));
}

// Relative entries inside a playlist resolve against the proxy URL on their own,
// but Jellyfin also emits server-absolute ones. Those would bypass the proxy —
// and arrive at Jellyfin unauthenticated — unless they are re-pointed here.
export function rewritePlaylist(body: string): string {
  return body
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();

      if (trimmed.startsWith("#")) {
        return line.replace(/URI="\/([^"]*)"/g, `URI="${PROXY_PREFIX}/$1"`);
      }

      return trimmed.startsWith("/") ? `${PROXY_PREFIX}${trimmed}` : line;
    })
    .join("\n");
}
