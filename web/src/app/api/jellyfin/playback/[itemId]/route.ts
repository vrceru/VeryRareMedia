import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getPlaybackInfo, type JellyfinMediaSource } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { proxiedStreamUrl } from "@/lib/jellyfin/streamProxy";
import type { PlaybackSource } from "@/lib/playback";

function sourceFor(itemId: string, source: JellyfinMediaSource): PlaybackSource {
  if (source.TranscodingUrl) {
    return {
      url: proxiedStreamUrl(source.TranscodingUrl),
      isHls: source.TranscodingUrl.includes(".m3u8"),
      liveStreamId: source.LiveStreamId,
    };
  }

  // A remote source Jellyfin is direct-playing (e.g. an IPTV channel piped
  // from an external CDN) has no local file to proxy — Path is already the
  // playable URL, so hand it back as-is rather than routing it through our
  // Videos/stream proxy, which only knows about locally-hosted media.
  if (source.IsRemote && source.Path) {
    return {
      url: source.Path,
      isHls: source.Container === "hls" || source.Path.includes(".m3u8"),
      liveStreamId: source.LiveStreamId,
    };
  }

  // No transcode offered and not a remote source means this is a real local
  // file Jellyfin says it can direct-play. `static=true` serves those raw
  // bytes over Range requests; the non-static endpoint expects transcoding
  // parameters we're not sending and otherwise responds 200 with an empty
  // body, which silently fails in the browser (DEMUXER_ERROR_COULD_NOT_OPEN).
  return {
    url: proxiedStreamUrl(`/Videos/${itemId}/stream?static=true&mediaSourceId=${source.Id}`),
    isHls: false,
    liveStreamId: source.LiveStreamId,
  };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ itemId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { itemId } = await params;

  try {
    const info = await getPlaybackInfo(
      session.jellyfinUserId,
      session.jellyfinAccessToken,
      itemId
    );

    const source = info.MediaSources?.[0];
    if (!source) {
      return NextResponse.json({ error: "This item has no playable source" }, { status: 404 });
    }

    return NextResponse.json(sourceFor(itemId, source));
  } catch (error) {
    return jellyfinErrorResponse(`playback: ${itemId}`, error);
  }
}
