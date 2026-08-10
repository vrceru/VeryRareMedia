// Shared playback contract between the negotiation route and the player UI.
// Safe to import from client components — no server-only code here.

import { proxiedStreamUrl } from "@/lib/jellyfin/streamProxy";

export interface AudioTrackOption {
  index: number;
  language: string | null;
  title: string;
  isDefault: boolean;
}

export interface SubtitleTrackOption {
  index: number;
  language: string | null;
  title: string;
  /** Proxied, ready-to-use WebVTT URL — pass straight to a <track> element. */
  url: string;
}

export interface TrickplayInfo {
  itemId: string;
  mediaSourceId: string;
  /** Width/height of a single thumbnail, in px. */
  width: number;
  height: number;
  /** How many thumbnails are packed into one sprite-sheet image, per axis. */
  tileWidth: number;
  tileHeight: number;
  thumbnailCount: number;
  intervalMs: number;
}

export interface TrickplayFrame {
  /** Proxied sprite-sheet image containing this frame — pass to a background-image. */
  tileUrl: string;
  /** Negative CSS background-position offsets that crop the sheet down to this one frame. */
  backgroundPositionX: number;
  backgroundPositionY: number;
  width: number;
  height: number;
}

// Trickplay images are packed into sprite sheets (tileWidth × tileHeight
// thumbnails per sheet) rather than one file per timestamp — this maps a
// timestamp to which sheet it's on and where within it, the same math
// Jellyfin's own web client uses.
export function trickplayFrameAt(info: TrickplayInfo, seconds: number): TrickplayFrame {
  const tilesPerImage = Math.max(1, info.tileWidth * info.tileHeight);
  const rawIndex = Math.floor((Math.max(0, seconds) * 1000) / info.intervalMs);
  const thumbnailIndex = Math.max(0, Math.min(rawIndex, info.thumbnailCount - 1));
  const tileImageIndex = Math.floor(thumbnailIndex / tilesPerImage);
  const positionInTile = thumbnailIndex % tilesPerImage;
  const col = positionInTile % info.tileWidth;
  const row = Math.floor(positionInTile / info.tileWidth);

  return {
    tileUrl: proxiedStreamUrl(
      `/Videos/${info.itemId}/Trickplay/${info.width}/${tileImageIndex}.jpg?mediaSourceId=${info.mediaSourceId}`
    ),
    // `|| 0` normalizes away -0 (col/row 0 would otherwise negate to -0).
    backgroundPositionX: -(col * info.width) || 0,
    backgroundPositionY: -(row * info.height) || 0,
    width: info.width,
    height: info.height,
  };
}

export interface PlaybackSource {
  /** A same-origin proxy URL for local sources, or an external CDN URL for a direct-played remote source (e.g. an IPTV channel). */
  url: string;
  /** HLS needs MediaSource Extensions; a direct file plays in <video> as-is. */
  isHls: boolean;
  /** Set when Jellyfin opened a tuner/live source that must be released with /LiveStreams/Close when playback ends. */
  liveStreamId?: string;
  audioTracks: AudioTrackOption[];
  selectedAudioIndex: number | null;
  subtitleTracks: SubtitleTrackOption[];
  /** Null when Trickplay hasn't been generated for this item yet. */
  trickplay: TrickplayInfo | null;
}

export const TICKS_PER_SECOND = 10_000_000;

export function secondsToTicks(seconds: number): number {
  return Math.max(0, Math.round(seconds * TICKS_PER_SECOND));
}

export interface IntroWindow {
  startSeconds: number;
  endSeconds: number;
}

const INTRO_CHAPTER_NAME_PATTERN = /\b(intro|opening|op)\b/i;

// Vanilla Jellyfin has no automatic intro-detection (that's a third-party
// plugin) — this only recognizes an explicitly named chapter in the file's
// own embedded metadata (common for anime rips: "Intro"/"Opening"/"OP"). A
// matched chapter with no following chapter has no defined end point, so it
// isn't offered rather than guessing where the intro actually stops.
export function findIntroWindow(
  chapters: { StartPositionTicks: number; Name?: string }[] | undefined
): IntroWindow | null {
  if (!chapters || chapters.length === 0) return null;

  const introIndex = chapters.findIndex((chapter) => chapter.Name && INTRO_CHAPTER_NAME_PATTERN.test(chapter.Name));
  if (introIndex === -1) return null;

  const next = chapters[introIndex + 1];
  if (!next) return null;

  return {
    startSeconds: chapters[introIndex].StartPositionTicks / TICKS_PER_SECOND,
    endSeconds: next.StartPositionTicks / TICKS_PER_SECOND,
  };
}

export type PlaybackReportEvent = "start" | "progress" | "stop";

// Fire-and-forget: a dropped progress report costs an accurate resume position,
// never the media the user is actually watching or listening to. Shared by the
// video and audio players so Jellyfin's resume position stays correct either way.
export function reportPlaybackEvent(
  itemId: string,
  event: PlaybackReportEvent,
  seconds: number,
  isPaused = false
): void {
  const body = JSON.stringify({
    itemId,
    event,
    positionTicks: secondsToTicks(seconds),
    isPaused,
  });

  // A normal fetch is cancelled when the page unloads, which is exactly when the
  // final "stop" report matters most.
  if (event === "stop" && typeof navigator.sendBeacon === "function") {
    navigator.sendBeacon("/api/jellyfin/playback/progress", new Blob([body], {
      type: "application/json",
    }));
    return;
  }

  void fetch("/api/jellyfin/playback/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";

  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  return hours > 0
    ? `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
    : `${minutes}:${secs.toString().padStart(2, "0")}`;
}
