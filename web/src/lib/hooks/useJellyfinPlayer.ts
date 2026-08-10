"use client";

import { useEffect, useRef, useState } from "react";
import type Hls from "hls.js";
import {
  reportPlaybackEvent,
  type AudioTrackOption,
  type PlaybackSource,
  type SubtitleTrackOption,
  type TrickplayInfo,
} from "@/lib/playback";

const PROGRESS_INTERVAL_MS = 10_000;

export type PlayerStatus = "loading" | "ready" | "error";

interface PlayerState {
  status: PlayerStatus;
  errorMessage: string | null;
}

interface TrackState {
  audioTracks: AudioTrackOption[];
  subtitleTracks: SubtitleTrackOption[];
  selectedAudioIndex: number | null;
  trickplay: TrickplayInfo | null;
}

const EMPTY_TRACKS: TrackState = {
  audioTracks: [],
  subtitleTracks: [],
  selectedAudioIndex: null,
  trickplay: null,
};

// Fire-and-forget: failing to release a tuner just leaves it held until
// Jellyfin's own timeout reclaims it, never blocks the user leaving the page.
function closeLiveStream(liveStreamId: string): void {
  const body = JSON.stringify({ liveStreamId });

  if (typeof navigator.sendBeacon === "function") {
    navigator.sendBeacon("/api/jellyfin/playback/close", new Blob([body], {
      type: "application/json",
    }));
    return;
  }

  void fetch("/api/jellyfin/playback/close", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

/**
 * Negotiates a playable source for `itemId`, attaches it to the returned video
 * ref (via MSE when the source is HLS), and keeps Jellyfin's resume position up
 * to date so the item shows up in Continue Watching.
 */
export function useJellyfinPlayer(itemId: string, startPositionSeconds = 0) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<PlayerState>({ status: "loading", errorMessage: null });
  const [tracks, setTracks] = useState<TrackState>(EMPTY_TRACKS);
  // Explicit override once the user picks a non-default audio track;
  // undefined means "let Jellyfin pick the default."
  const [audioStreamIndex, setAudioStreamIndex] = useState<number | undefined>(undefined);
  // Where to resume after (re)attaching — the initial position on first
  // mount, or wherever playback was when switching audio tracks.
  const resumeAtRef = useRef(startPositionSeconds);

  useEffect(() => {
    let cancelled = false;
    let hls: Hls | null = null;
    let liveStreamId: string | undefined;

    async function attach() {
      const query = audioStreamIndex !== undefined ? `?audioStreamIndex=${audioStreamIndex}` : "";
      const response = await fetch(`/api/jellyfin/playback/${itemId}${query}`);

      if (!response.ok) {
        if (!cancelled) {
          setState({
            status: "error",
            errorMessage:
              response.status === 404
                ? "This title has no playable video file on the server."
                : "The media server couldn't start this stream.",
          });
        }
        return;
      }

      const source = (await response.json()) as PlaybackSource;
      liveStreamId = source.liveStreamId;

      if (!cancelled) {
        setTracks({
          audioTracks: source.audioTracks,
          subtitleTracks: source.subtitleTracks,
          selectedAudioIndex: source.selectedAudioIndex,
          trickplay: source.trickplay,
        });
      }

      const video = videoRef.current;
      if (cancelled || !video) return;

      // Safari plays HLS natively; everywhere else needs Media Source Extensions.
      const nativeHls = video.canPlayType("application/vnd.apple.mpegurl") !== "";

      if (source.isHls && !nativeHls) {
        const { default: HlsClass } = await import("hls.js");
        if (cancelled) return;

        if (!HlsClass.isSupported()) {
          setState({
            status: "error",
            errorMessage: "This browser can't play the format the server offered.",
          });
          return;
        }

        hls = new HlsClass({ enableWorker: true });
        hls.loadSource(source.url);
        hls.attachMedia(video);
        hls.on(HlsClass.Events.ERROR, (_event, data) => {
          if (!data.fatal || cancelled) return;
          setState({ status: "error", errorMessage: "The stream stopped unexpectedly." });
        });
      } else {
        video.src = source.url;
      }

      if (resumeAtRef.current > 0) {
        video.currentTime = resumeAtRef.current;
      }

      setState({ status: "ready", errorMessage: null });
    }

    attach().catch(() => {
      if (!cancelled) {
        setState({ status: "error", errorMessage: "Couldn't reach the media server." });
      }
    });

    return () => {
      cancelled = true;
      hls?.destroy();
      if (liveStreamId) closeLiveStream(liveStreamId);
    };
  }, [itemId, audioStreamIndex]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || state.status !== "ready") return;

    const onPlay = () => reportPlaybackEvent(itemId, "start", video.currentTime);
    const onPause = () => reportPlaybackEvent(itemId, "progress", video.currentTime, true);
    const interval = setInterval(() => {
      if (!video.paused) reportPlaybackEvent(itemId, "progress", video.currentTime);
    }, PROGRESS_INTERVAL_MS);

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);

    return () => {
      clearInterval(interval);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      reportPlaybackEvent(itemId, "stop", video.currentTime);
    };
  }, [itemId, state.status]);

  function play(): void {
    videoRef.current?.play().catch(() => {});
  }

  function pause(): void {
    videoRef.current?.pause();
  }

  function seekTo(seconds: number): void {
    const video = videoRef.current;
    if (!video) return;
    const max = Number.isFinite(video.duration) ? video.duration : seconds;
    video.currentTime = Math.max(0, Math.min(seconds, max));
  }

  // Switching audio tracks may need a different transcode, so it re-runs the
  // full negotiate-and-attach flow above (triggered by audioStreamIndex
  // changing) — preserve where playback was instead of restarting from zero.
  function switchAudioTrack(index: number): void {
    resumeAtRef.current = videoRef.current?.currentTime ?? 0;
    setState({ status: "loading", errorMessage: null });
    setAudioStreamIndex(index);
  }

  return { videoRef, ...state, ...tracks, play, pause, seekTo, switchAudioTrack };
}
