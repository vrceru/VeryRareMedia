import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getPlaybackInfo, type JellyfinMediaSource, type JellyfinMediaStream } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { proxiedStreamUrl } from "@/lib/jellyfin/streamProxy";
import type { AudioTrackOption, PlaybackSource, SubtitleTrackOption } from "@/lib/playback";

// Jellyfin can convert these text-based formats to external WebVTT on
// request; image/bitmap subtitle formats (PGS, VobSub) can't be converted
// this way and would need to be burned in via transcode instead, which this
// external-URL approach doesn't support — so they're left off the list
// rather than offered as an option that would silently fail to render.
const EXTERNAL_SUBTITLE_CODECS = new Set(["srt", "subrip", "ass", "ssa", "vtt", "webvtt"]);

function trackTitle(stream: JellyfinMediaStream, fallbackPrefix: string): string {
  return stream.DisplayTitle ?? stream.Language ?? `${fallbackPrefix} ${stream.Index}`;
}

function buildTracks(
  itemId: string,
  source: JellyfinMediaSource
): { audioTracks: AudioTrackOption[]; subtitleTracks: SubtitleTrackOption[] } {
  const streams = source.MediaStreams ?? [];

  const audioTracks: AudioTrackOption[] = streams
    .filter((stream) => stream.Type === "Audio")
    .map((stream) => ({
      index: stream.Index,
      language: stream.Language ?? null,
      title: trackTitle(stream, "Audio"),
      isDefault: stream.IsDefault ?? false,
    }));

  const subtitleTracks: SubtitleTrackOption[] = streams
    .filter((stream) => stream.Type === "Subtitle" && stream.Codec && EXTERNAL_SUBTITLE_CODECS.has(stream.Codec.toLowerCase()))
    .map((stream) => ({
      index: stream.Index,
      language: stream.Language ?? null,
      title: trackTitle(stream, "Subtitle"),
      url: proxiedStreamUrl(
        stream.DeliveryUrl ?? `/Videos/${itemId}/${source.Id}/Subtitles/${stream.Index}/Stream.vtt`
      ),
    }));

  return { audioTracks, subtitleTracks };
}

function sourceFor(itemId: string, source: JellyfinMediaSource, requestedAudioIndex?: number): PlaybackSource {
  const { audioTracks, subtitleTracks } = buildTracks(itemId, source);
  const selectedAudioIndex = requestedAudioIndex ?? source.DefaultAudioStreamIndex ?? null;

  if (source.TranscodingUrl) {
    return {
      url: proxiedStreamUrl(source.TranscodingUrl),
      isHls: source.TranscodingUrl.includes(".m3u8"),
      liveStreamId: source.LiveStreamId,
      audioTracks,
      selectedAudioIndex,
      subtitleTracks,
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
      audioTracks,
      selectedAudioIndex,
      subtitleTracks,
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
    audioTracks,
    selectedAudioIndex,
    subtitleTracks,
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ itemId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { itemId } = await params;

  const rawAudioIndex = new URL(request.url).searchParams.get("audioStreamIndex");
  const parsedAudioIndex = rawAudioIndex !== null ? Number(rawAudioIndex) : undefined;
  const audioStreamIndex = parsedAudioIndex !== undefined && Number.isFinite(parsedAudioIndex) ? parsedAudioIndex : undefined;

  try {
    const info = await getPlaybackInfo(
      session.jellyfinUserId,
      session.jellyfinAccessToken,
      itemId,
      { audioStreamIndex }
    );

    const source = info.MediaSources?.[0];
    if (!source) {
      return NextResponse.json({ error: "This item has no playable source" }, { status: 404 });
    }

    return NextResponse.json(sourceFor(itemId, source, audioStreamIndex));
  } catch (error) {
    return jellyfinErrorResponse(`playback: ${itemId}`, error);
  }
}
