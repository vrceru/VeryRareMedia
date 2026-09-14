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

/** Strips token params from a path-with-optional-query, leaving the path alone. */
function scrubQuery(pathWithQuery: string): string {
  const [rawPath, rawQuery = ""] = pathWithQuery.split("?");
  if (rawQuery.length === 0) return rawPath;

  const search = new URLSearchParams(rawQuery);
  stripTokenParams(search);

  const query = search.toString();
  return query ? `${rawPath}?${query}` : rawPath;
}

/** Turns a Jellyfin-relative media path into a same-origin, token-free proxy URL. */
export function proxiedStreamUrl(path: string): string {
  const scrubbed = scrubQuery(path);
  const prefixed = scrubbed.startsWith("/") ? scrubbed : `/${scrubbed}`;

  return `${PROXY_PREFIX}${prefixed}`;
}

const PLAYLIST_CONTENT_TYPES = ["mpegurl", "vnd.apple.mpegurl"];

export function isPlaylistContentType(contentType: string): boolean {
  return PLAYLIST_CONTENT_TYPES.some((type) => contentType.toLowerCase().includes(type));
}

// Relative entries inside a playlist resolve against the proxy URL on their own,
// but Jellyfin also emits server-absolute ones. Those would bypass the proxy —
// and arrive at Jellyfin unauthenticated — unless they are re-pointed here.
//
// Every URL is also scrubbed of access tokens, absolute or not: Jellyfin
// embeds api_key in the segment/key URLs it writes into its own playlists,
// and this playlist body is handed straight to the browser. Re-pointing a URL
// at the proxy without stripping its token would leak the very credential the
// proxy exists to keep server-side.
function rewritePlaylistUrl(url: string): string {
  const scrubbed = scrubQuery(url);
  return scrubbed.startsWith("/") ? `${PROXY_PREFIX}${scrubbed}` : scrubbed;
}

export function rewritePlaylist(body: string): string {
  return body
    .split("\n")
    .map((line) => {
      const trimmed = line.trim();

      if (trimmed.startsWith("#")) {
        return line.replace(/URI="([^"]*)"/g, (_match, uri: string) => `URI="${rewritePlaylistUrl(uri)}"`);
      }

      if (trimmed.length === 0) return line;

      return rewritePlaylistUrl(trimmed);
    })
    .join("\n");
}
