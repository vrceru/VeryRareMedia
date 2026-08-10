"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { formatTimecode, trickplayFrameAt, type TrickplayInfo } from "@/lib/playback";

// Controls fade out after this long with no pointer activity, matching the
// feel of native <video controls> — but stay visible whenever paused, since
// hiding controls on a paused frame just strands the user.
const HIDE_DELAY_MS = 2800;

interface PlayerControlsProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  containerRef: RefObject<HTMLDivElement | null>;
  trickplay: TrickplayInfo | null;
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
      <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  );
}

function VolumeIcon({ level }: { level: "off" | "low" | "high" }) {
  if (level === "off") {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
        <path d="M11 5 6 9H3v6h3l5 4V5Z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m16 9 5 6M21 9l-5 6" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d={level === "high" ? "M15.5 8.5a5 5 0 0 1 0 7M18 6a9 9 0 0 1 0 12" : "M15.5 9.5a3 3 0 0 1 0 5"}
        strokeLinecap="round"
      />
    </svg>
  );
}

function FullscreenIcon({ active }: { active: boolean }) {
  return active ? (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="M9 4v3a2 2 0 0 1-2 2H4M20 9h-3a2 2 0 0 1-2-2V4M4 15h3a2 2 0 0 1 2 2v3M15 20v-3a2 2 0 0 1 2-2h3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
      <path d="M4 9V6a2 2 0 0 1 2-2h3M20 9V6a2 2 0 0 0-2-2h-3M4 15v3a2 2 0 0 0 2 2h3M20 15v3a2 2 0 0 1-2 2h-3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function PlayerControls({ videoRef, containerRef, trickplay }: PlayerControlsProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [hover, setHover] = useState<{ x: number; seconds: number } | null>(null);
  const [visible, setVisible] = useState(true);

  const barRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    function onTimeUpdate() {
      if (!scrubbing) setCurrentTime(video!.currentTime);
    }
    function onDurationChange() {
      setDuration(Number.isFinite(video!.duration) ? video!.duration : 0);
    }
    function onPlay() {
      setIsPlaying(true);
    }
    function onPause() {
      setIsPlaying(false);
    }
    function onVolumeChange() {
      setVolume(video!.volume);
      setMuted(video!.muted);
    }
    function onProgress() {
      const ranges = video!.buffered;
      if (ranges.length > 0) setBufferedEnd(ranges.end(ranges.length - 1));
    }

    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("durationchange", onDurationChange);
    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("volumechange", onVolumeChange);
    video.addEventListener("progress", onProgress);

    setIsPlaying(!video.paused);
    setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    setVolume(video.volume);
    setMuted(video.muted);

    return () => {
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("durationchange", onDurationChange);
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("volumechange", onVolumeChange);
      video.removeEventListener("progress", onProgress);
    };
  }, [videoRef, scrubbing]);

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    }

    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, [containerRef]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function scheduleHide() {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => setVisible(false), HIDE_DELAY_MS);
    }

    function handleActivity() {
      setVisible(true);
      scheduleHide();
    }

    container.addEventListener("mousemove", handleActivity);
    container.addEventListener("touchstart", handleActivity);
    scheduleHide();

    return () => {
      container.removeEventListener("mousemove", handleActivity);
      container.removeEventListener("touchstart", handleActivity);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [containerRef]);

  function secondsForClientX(clientX: number): number {
    const bar = barRef.current;
    if (!bar || duration <= 0) return 0;
    const rect = bar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * duration;
  }

  function handleBarPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const bar = barRef.current;
    if (!bar) return;
    const seconds = secondsForClientX(event.clientX);
    setHover({ x: event.clientX - bar.getBoundingClientRect().left, seconds });
    if (scrubbing) setCurrentTime(seconds);
  }

  function handleBarPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    setScrubbing(true);
    setCurrentTime(secondsForClientX(event.clientX));
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function commitScrub() {
    if (!scrubbing) return;
    const video = videoRef.current;
    if (video) video.currentTime = Math.max(0, Math.min(currentTime, duration || currentTime));
    setScrubbing(false);
  }

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  }

  function toggleMute() {
    const video = videoRef.current;
    if (video) video.muted = !video.muted;
  }

  function handleVolumeInput(event: React.ChangeEvent<HTMLInputElement>) {
    const video = videoRef.current;
    if (!video) return;
    const value = Number(event.target.value);
    video.volume = value;
    video.muted = value === 0;
  }

  function toggleFullscreen() {
    const container = containerRef.current;
    if (!container) return;

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      container.requestFullscreen().catch(() => {});
    }
  }

  const previewFrame = trickplay && hover ? trickplayFrameAt(trickplay, hover.seconds) : null;
  const playedPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const bufferedPercent = duration > 0 ? (bufferedEnd / duration) * 100 : 0;
  const effectiveVolume = muted ? 0 : volume;
  const shown = visible || !isPlaying;

  return (
    <div
      className={`
        absolute inset-x-0 bottom-0 z-10 px-4 pb-3 pt-10
        bg-gradient-to-t from-black/90 via-black/40 to-transparent
        transition-opacity duration-300
        ${shown ? "opacity-100" : "pointer-events-none opacity-0"}
      `}
    >
      <div
        ref={barRef}
        onPointerMove={handleBarPointerMove}
        onPointerLeave={() => !scrubbing && setHover(null)}
        onPointerDown={handleBarPointerDown}
        onPointerUp={commitScrub}
        className="group relative flex h-4 cursor-pointer items-center"
      >
        <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/20">
          <div className="absolute inset-y-0 left-0 bg-white/30" style={{ width: `${bufferedPercent}%` }} />
          <div className="absolute inset-y-0 left-0 bg-[#D4AF37]" style={{ width: `${playedPercent}%` }} />
        </div>

        <div
          className={`
            absolute h-3 w-3 -translate-x-1/2 rounded-full bg-[#D4AF37] shadow
            transition-opacity
            ${scrubbing ? "opacity-100" : "opacity-0 group-hover:opacity-100"}
          `}
          style={{ left: `${playedPercent}%` }}
        />

        {hover && (
          <div
            className="pointer-events-none absolute bottom-6 -translate-x-1/2 overflow-hidden rounded-lg border border-white/10 bg-black shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
            style={{ left: hover.x }}
          >
            {previewFrame && (
              <div
                style={{
                  width: previewFrame.width,
                  height: previewFrame.height,
                  backgroundImage: `url(${previewFrame.tileUrl})`,
                  backgroundPosition: `${previewFrame.backgroundPositionX}px ${previewFrame.backgroundPositionY}px`,
                }}
              />
            )}
            <p className="px-2 py-1 text-center text-xs font-medium text-white">{formatTimecode(hover.seconds)}</p>
          </div>
        )}
      </div>

      <div className="mt-2 flex items-center gap-3">
        <button
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause" : "Play"}
          className="text-white transition hover:text-[#D4AF37]"
        >
          {isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>

        <span className="text-xs tabular-nums text-white/70">
          {formatTimecode(currentTime)} / {formatTimecode(duration)}
        </span>

        <div className="flex-1" />

        <div className="flex items-center gap-2">
          <button
            onClick={toggleMute}
            aria-label={effectiveVolume === 0 ? "Unmute" : "Mute"}
            className="text-white transition hover:text-[#D4AF37]"
          >
            <VolumeIcon level={effectiveVolume === 0 ? "off" : effectiveVolume < 0.5 ? "low" : "high"} />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={effectiveVolume}
            onChange={handleVolumeInput}
            aria-label="Volume"
            className="h-1 w-20 accent-[#D4AF37]"
          />
        </div>

        <button
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="text-white transition hover:text-[#D4AF37]"
        >
          <FullscreenIcon active={isFullscreen} />
        </button>
      </div>
    </div>
  );
}
