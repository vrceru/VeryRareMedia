import { describe, expect, it } from "vitest";
import { PROXY_PREFIX, proxiedStreamUrl, rewritePlaylist, isPlaylistContentType } from "@/lib/jellyfin/streamProxy";

describe("proxiedStreamUrl", () => {
  it("prefixes a Jellyfin-relative path and keeps non-token query params", () => {
    expect(proxiedStreamUrl("/Videos/abc/stream?static=true&mediaSourceId=xyz")).toBe(
      `${PROXY_PREFIX}/Videos/abc/stream?static=true&mediaSourceId=xyz`
    );
  });

  it("strips access tokens out of the query string", () => {
    const url = proxiedStreamUrl("/Videos/abc/stream?api_key=SECRET&static=true");
    expect(url).not.toContain("SECRET");
    expect(url).toContain("static=true");
  });

  it("tolerates a path with no leading slash", () => {
    expect(proxiedStreamUrl("Videos/abc/stream")).toBe(`${PROXY_PREFIX}/Videos/abc/stream`);
  });
});

describe("isPlaylistContentType", () => {
  it("recognizes HLS playlist content types", () => {
    expect(isPlaylistContentType("application/vnd.apple.mpegurl")).toBe(true);
    expect(isPlaylistContentType("application/x-mpegURL")).toBe(true);
    expect(isPlaylistContentType("video/mp4")).toBe(false);
  });
});

describe("rewritePlaylist", () => {
  it("re-points server-absolute segment paths at the proxy", () => {
    const body = ["#EXTM3U", "#EXTINF:6.0,", "/Videos/abc/hls1/main/0.ts"].join("\n");
    expect(rewritePlaylist(body)).toContain(`${PROXY_PREFIX}/Videos/abc/hls1/main/0.ts`);
  });

  it("re-points server-absolute URI= attributes at the proxy", () => {
    const body = '#EXT-X-KEY:METHOD=AES-128,URI="/Videos/abc/hls1/main/key"';
    expect(rewritePlaylist(body)).toContain(`URI="${PROXY_PREFIX}/Videos/abc/hls1/main/key"`);
  });

  it("leaves relative segment paths alone — they resolve against the proxy URL already", () => {
    const body = ["#EXTM3U", "hls1/main/0.ts"].join("\n");
    expect(rewritePlaylist(body)).toContain("hls1/main/0.ts");
    expect(rewritePlaylist(body)).not.toContain(PROXY_PREFIX);
  });

  // The whole point of the proxy is that a Jellyfin access token never reaches
  // the browser — but Jellyfin embeds api_key in the segment URLs it writes
  // into its own playlists, so rewriting has to scrub them the same way
  // proxiedStreamUrl does.
  it("strips access tokens out of segment URLs", () => {
    const body = ["#EXTM3U", "/Videos/abc/hls1/main/0.ts?api_key=SECRET&runtimeTicks=0"].join("\n");
    const rewritten = rewritePlaylist(body);

    expect(rewritten).not.toContain("SECRET");
    expect(rewritten).toContain("runtimeTicks=0");
  });

  it("strips access tokens out of URI= attributes", () => {
    const body = '#EXT-X-KEY:METHOD=AES-128,URI="/Videos/abc/hls1/main/key?ApiKey=SECRET"';
    expect(rewritePlaylist(body)).not.toContain("SECRET");
  });

  it("strips a token from a relative segment URL too", () => {
    const body = ["#EXTM3U", "hls1/main/0.ts?X-Emby-Token=SECRET"].join("\n");
    expect(rewritePlaylist(body)).not.toContain("SECRET");
  });
});
