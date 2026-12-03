"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { formatTimecode } from "@/lib/playback";
import { lookupMetadata } from "@/lib/lyrics/cleanTitle";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import hud from "@/components/media/browse/MobileHud.module.css";
import CurrentTrackLikeButton from "@/components/music/CurrentTrackLikeButton";
import ProgressBar from "@/components/music/ProgressBar";
import TrackArt from "@/components/music/TrackArt";
import MiniPlayerPipContent from "@/components/music/MiniPlayerPipContent";
import ConnectMenu from "@/components/music/ConnectMenu";
import {
  FullscreenIcon,
  LyricsIcon,
  MiniPlayerIcon,
  PauseIcon,
  PlayIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  SkipNextIcon,
  SkipPreviousIcon,
  VolumeIcon,
} from "@/components/music/icons";

interface DocumentPictureInPicture {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
}

function getPipApi(): DocumentPictureInPicture | undefined {
  return (window as unknown as { documentPictureInPicture?: DocumentPictureInPicture })
    .documentPictureInPicture;
}

function copyStylesInto(target: Document) {
  Array.from(document.styleSheets).forEach((styleSheet) => {
    try {
      const rules = Array.from(styleSheet.cssRules)
        .map((rule) => rule.cssText)
        .join("\n");
      const style = target.createElement("style");
      style.textContent = rules;
      target.head.appendChild(style);
    } catch {
      if (styleSheet.href) {
        const link = target.createElement("link");
        link.rel = "stylesheet";
        link.href = styleSheet.href;
        target.head.appendChild(link);
      }
    }
  });
}

function useDraggable(defaultPosition: { x: number; y: number }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragState = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null
  );

  function handlePointerDown(event: ReactPointerEvent) {
    if ((event.target as HTMLElement).closest("button, input")) return;
    dragState.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    (event.target as HTMLElement).setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent) {
    if (!dragState.current) return;
    const dx = event.clientX - dragState.current.startX;
    const dy = event.clientY - dragState.current.startY;
    setOffset({ x: dragState.current.originX + dx, y: dragState.current.originY + dy });
  }

  function handlePointerUp() {
    dragState.current = null;
  }

  return {
    style: { transform: `translate(${offset.x}px, ${offset.y}px)` },
    handlers: { onPointerDown: handlePointerDown, onPointerMove: handlePointerMove, onPointerUp: handlePointerUp },
    defaultPosition,
  };
}

export default function NowPlayingBar() {
  const {
    isExpanded,
    currentTrack,
    canControlSession,
    upNext,
    isPlaying,
    shuffle,
    repeatMode,
    isQueueOpen,
    isCompactBar,
    volume,
    isMuted,
    nowPlayingPanel,
    currentTime,
    duration,
    playbackError,
    togglePlayPause,
    skipNext,
    skipPrev,
    seekTo,
    toggleShuffle,
    cycleRepeat,
    expandPlayer,
    toggleQueue,
    setCompactBar,
    setVolume,
    toggleMute,
    setNowPlayingPanel,
    pausePlayback,
  } = useMusicPlayer();

  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const returningToMainRef = useRef(false);
  const drag = useDraggable({ x: 0, y: 0 });

  // The full-width bar only makes sense on the Music page itself, where the
  // layout (rail/queue columns) is built around it. Everywhere else in the
  // app, fall back to the same draggable mini card the manual "mini player"
  // toggle already uses — but without triggering a real OS Picture-in-Picture
  // window, which stays an explicit opt-in via that toggle.
  const pathname = usePathname();
  const onMusicPage = pathname?.startsWith("/home/music") ?? false;
  const showMiniPlayer = isCompactBar || !onMusicPage;

  useEffect(() => {
    if (!isCompactBar) {
      if (pipWindow) {
        returningToMainRef.current = true;
        pipWindow.close();
      }
      return;
    }

    const dpip = getPipApi();
    if (!dpip || pipWindow) return;

    let cancelled = false;

    dpip
      .requestWindow({ width: 300, height: 260 })
      .then((pipWin) => {
        if (cancelled) {
          pipWin.close();
          return;
        }
        copyStylesInto(pipWin.document);
        pipWin.document.body.style.margin = "0";
        pipWin.document.body.style.background = "#000";
        pipWin.addEventListener(
          "pagehide",
          () => {
            setPipWindow(null);
            if (!returningToMainRef.current) {
              pausePlayback();
              setCompactBar(false);
            }
            returningToMainRef.current = false;
          },
          { once: true }
        );
        setPipWindow(pipWin);
      })
      .catch(() => {
        // PiP request blocked or denied — fall back to the in-page mini player.
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCompactBar]);

  if (!currentTrack) {
    return null;
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const volumePercent = isMuted ? 0 : volume;
  const mobileTrack = lookupMetadata(currentTrack.title, currentTrack.artistName ?? "");
  const phoneBar = !isExpanded && (
    <section
      aria-label="Mini-player"
      className={`${hud.mini} ${hud.glass} z-[55] hidden grid-cols-[2.75rem_minmax(0,1fr)_2.75rem_auto] items-center gap-1 overflow-hidden rounded-[1.35rem] px-2 py-1.5 max-[375px]:grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] hud:grid`}
    >
      <button
        type="button"
        onClick={() => {
          setNowPlayingPanel("lyrics");
          expandPlayer();
        }}
        aria-label="Open lyrics from album artwork"
        title="Open lyrics"
        className="relative size-11 rounded-lg focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
      >
        <TrackArt albumId={currentTrack.albumId} title={mobileTrack.title} className="size-full text-xs" />
        <span aria-hidden className="absolute right-0 bottom-0 grid size-5 place-items-center rounded-tl-md bg-black/90 text-[#D4AF37]">
          <LyricsIcon className="size-3" />
        </span>
      </button>
      <button type="button" onClick={expandPlayer} aria-label="Open Now Playing" className="min-w-0 self-stretch rounded px-1 text-left focus-visible:outline-2 focus-visible:outline-[#D4AF37]">
        <span className="block truncate text-sm font-semibold">{mobileTrack.title}</span>
        <span className={`block truncate text-xs ${playbackError ? "text-red-300" : "text-white/65"}`}>
          {playbackError ?? (mobileTrack.artist || "Unknown Artist")}
        </span>
      </button>
      <CurrentTrackLikeButton />
      <div role="group" aria-label="Playback controls" className="flex items-center justify-center max-[375px]:col-span-3">
        <button type="button" disabled={!canControlSession} onClick={skipPrev} aria-label="Previous track" className="grid size-11 place-items-center rounded-full text-white/85 focus-visible:outline-2 focus-visible:outline-[#D4AF37] disabled:opacity-35">
          <SkipPreviousIcon className="size-5" />
        </button>
        <button type="button" disabled={!canControlSession} onClick={togglePlayPause} aria-label={isPlaying ? "Pause" : "Play"} className="grid size-11 place-items-center rounded-full bg-white text-black focus-visible:outline-2 focus-visible:outline-[#D4AF37] disabled:opacity-35">
          {isPlaying ? <PauseIcon className="size-5" /> : <PlayIcon className="ml-0.5 size-5" />}
        </button>
        <button type="button" onClick={skipNext} disabled={!canControlSession || (upNext.length === 0 && repeatMode !== "all")} aria-label="Next track" className="grid size-11 place-items-center rounded-full text-white/85 focus-visible:outline-2 focus-visible:outline-[#D4AF37] disabled:opacity-35">
          <SkipNextIcon className="size-5" />
        </button>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0">
        <ProgressBar progress={progressPercent} className="h-0.5 rounded-none" />
      </div>
    </section>
  );

  const pipPortal = pipWindow
    ? createPortal(
        <MiniPlayerPipContent onClose={() => pipWindow.close()} />,
        pipWindow.document.body
      )
    : null;

  if (isCompactBar && pipWindow) {
    return (
      <>
        {phoneBar}
        <div
          className="
            fixed
            bottom-0
            left-0
            right-0
            z-50
            flex
            items-center
            gap-3
            border-t
            border-white/10
            bg-black/90
            px-6
            py-3
            backdrop-blur-2xl
            hud:hidden
          "
        >
          <TrackArt
            albumId={currentTrack.albumId}
            title={currentTrack.title}
            className="h-10 w-10 shrink-0 text-xs"
          />

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{currentTrack.title}</p>
            <p className="truncate text-xs text-white/50">Playing in Mini Player</p>
          </div>

          <CurrentTrackLikeButton className="size-9" />
          <button
            onClick={() => setCompactBar(false)}
            title="Show main player"
            className="
              flex
              items-center
              gap-2
              rounded-full
              border
              border-white/15
              px-4
              py-2
              text-xs
              font-medium
              text-white/70
              transition
              hover:border-[#D4AF37]/40
              hover:text-white
            "
          >
            <MiniPlayerIcon className="h-3.5 w-3.5" />
            Show Main Player
          </button>
        </div>
        {pipPortal}
      </>
    );
  }

  if (showMiniPlayer) {
    return (
      <>
      {phoneBar}
      <div
        {...drag.handlers}
        style={drag.style}
        className="
          fixed
          bottom-4
          right-4
          z-50
          flex
          w-80
          touch-none
          items-center
          gap-2
          rounded-xl
          border
          border-white/10
          bg-black/90
          p-3
          shadow-[0_20px_50px_rgba(0,0,0,0.6)]
          backdrop-blur-2xl
          hud:hidden
        "
      >
        <TrackArt
          albumId={currentTrack.albumId}
          title={currentTrack.title}
          className="h-12 w-12 shrink-0 text-xs"
        />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{currentTrack.title}</p>
          <p className="truncate text-xs text-white/50">{currentTrack.artistName ?? "Unknown Artist"}</p>
        </div>

        <CurrentTrackLikeButton className="size-8" iconClassName="size-4" />
        <button
          onClick={skipPrev}
          aria-label="Previous track"
          title="Previous track"
          className="text-white/70 transition hover:text-white"
        >
          <SkipPreviousIcon className="h-4 w-4" />
        </button>

        <button
          onClick={togglePlayPause}
          aria-label={isPlaying ? "Pause" : "Play"}
          title={isPlaying ? "Pause" : "Play"}
          className="
            flex
            h-8
            w-8
            shrink-0
            items-center
            justify-center
            rounded-full
            bg-white
            text-black
            transition
            hover:bg-white/90
          "
        >
          {isPlaying ? <PauseIcon className="h-3.5 w-3.5" /> : <PlayIcon className="ml-0.5 h-3.5 w-3.5" />}
        </button>

        <button
          onClick={skipNext}
          aria-label="Next track"
          title="Next track"
          className="text-white/70 transition hover:text-white"
        >
          <SkipNextIcon className="h-4 w-4" />
        </button>

        <button
          onClick={() => {
            pausePlayback();
            setCompactBar(false);
          }}
          aria-label="Close mini player"
          title="Close mini player"
          className="text-white/50 transition hover:text-white"
        >
          <MiniPlayerIcon className="h-4 w-4" />
        </button>
      </div>
      </>
    );
  }

  return (
    <>
    {phoneBar}
    <div
      className="
        fixed
        bottom-0
        left-0
        right-0
        z-50
        border-t
        border-white/10
        bg-black/90
        px-6
        py-3
        backdrop-blur-2xl
        hud:hidden
      "
    >
      <div className="mx-auto flex max-w-[1600px] items-center gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none sm:w-64">
          <button
            onClick={expandPlayer}
            aria-label="Expand player"
            title="Expand player"
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <TrackArt
              albumId={currentTrack.albumId}
              title={currentTrack.title}
              className="h-14 w-14 shrink-0 text-xs shadow-[0_4px_16px_rgba(0,0,0,0.4)]"
            />

            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{currentTrack.title}</p>
              <p className="truncate text-xs text-white/50">
                {playbackError ?? currentTrack.artistName ?? "Unknown Artist"}
              </p>
            </div>
          </button>

          <CurrentTrackLikeButton className="size-9" iconClassName="size-4" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-center gap-2 max-sm:flex-none">
          <div className="hidden items-center gap-5 md:flex">
            <button
              onClick={toggleShuffle}
              aria-label="Shuffle"
              title="Shuffle"
              aria-pressed={shuffle}
              className={`transition ${shuffle ? "text-[#D4AF37]" : "text-white/50 hover:text-white"}`}
            >
              <ShuffleIcon className="h-4 w-4" />
            </button>

            <button
              onClick={skipPrev}
              aria-label="Previous track"
              title="Previous track"
              className="text-white/70 transition hover:text-white"
            >
              <SkipPreviousIcon className="h-5 w-5" />
            </button>

            <button
              onClick={togglePlayPause}
              aria-label={isPlaying ? "Pause" : "Play"}
              title={isPlaying ? "Pause" : "Play"}
              className="
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-full
                bg-white
                text-black
                transition
                hover:bg-white/90
              "
            >
              {isPlaying ? (
                <PauseIcon className="h-4 w-4" />
              ) : (
                <PlayIcon className="ml-0.5 h-4 w-4" />
              )}
            </button>

            <button
              onClick={skipNext}
              aria-label="Next track"
              title="Next track"
              className="text-white/70 transition hover:text-white"
            >
              <SkipNextIcon className="h-5 w-5" />
            </button>

            <button
              onClick={cycleRepeat}
              aria-label="Repeat"
              title="Repeat"
              aria-pressed={repeatMode !== "off"}
              className={`transition ${repeatMode !== "off" ? "text-[#D4AF37]" : "text-white/50 hover:text-white"}`}
            >
              <RepeatIcon className="h-4 w-4" active={repeatMode === "one" ? "one" : undefined} />
            </button>
          </div>

          <button
            onClick={togglePlayPause}
            aria-label={isPlaying ? "Pause" : "Play"}
            className="
              flex
              h-9
              w-9
              shrink-0
              items-center
              justify-center
              rounded-full
              bg-white
              text-black
              transition
              hover:bg-white/90
              md:hidden
            "
          >
            {isPlaying ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="ml-0.5 h-4 w-4" />}
          </button>

          <div className="hidden w-full max-w-xl items-center gap-3 sm:flex">
            <span className="w-10 shrink-0 text-right text-[11px] text-white/40">
              {formatTimecode(currentTime)}
            </span>
            <ProgressBar
              progress={progressPercent}
              onSeek={(percent) => seekTo((percent / 100) * duration)}
            />
            <span className="w-10 shrink-0 text-[11px] text-white/40">
              {duration > 0 ? formatTimecode(duration) : currentTrack.duration ?? "0:00"}
            </span>
          </div>
        </div>

        <div className="hidden items-center gap-4 sm:flex sm:w-64 sm:justify-end">
          <button
            onClick={() => {
              setNowPlayingPanel(nowPlayingPanel === "lyrics" ? null : "lyrics");
              expandPlayer();
            }}
            aria-label="Lyrics"
            title="Lyrics"
            aria-pressed={nowPlayingPanel === "lyrics"}
            className={`transition ${nowPlayingPanel === "lyrics" ? "text-[#D4AF37]" : "text-white/50 hover:text-white"}`}
          >
            <LyricsIcon className="h-4 w-4" />
          </button>

          <button
            onClick={toggleQueue}
            aria-label="Queue"
            title="Queue"
            aria-pressed={isQueueOpen}
            className={`transition ${isQueueOpen ? "text-[#D4AF37]" : "text-white/50 hover:text-white"}`}
          >
            <QueueIcon className="h-4 w-4" />
          </button>

          <ConnectMenu />

          <div className="hidden items-center gap-2 sm:flex">
            <button
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute" : "Mute"}
              title={isMuted ? "Unmute" : "Mute"}
              className="text-white/50 transition hover:text-white"
            >
              <VolumeIcon className="h-4 w-4" muted={isMuted || volume === 0} />
            </button>

            <input
              type="range"
              min={0}
              max={100}
              value={volumePercent}
              onChange={(event) => setVolume(Number(event.target.value))}
              aria-label="Volume"
              title="Volume"
              className="music-volume-slider h-1 w-20 cursor-pointer rounded-full"
              style={{
                backgroundImage: `linear-gradient(to right, #D4AF37 ${volumePercent}%, rgb(255 255 255 / 15%) ${volumePercent}%)`,
              }}
            />
          </div>

          <button
            onClick={() => setCompactBar(true)}
            aria-label="Open mini player"
            title="Open mini player"
            aria-pressed={isCompactBar}
            className="text-white/50 transition hover:text-white"
          >
            <MiniPlayerIcon className="h-4 w-4" />
          </button>

          <button
            onClick={expandPlayer}
            aria-label="Full screen"
            title="Full screen"
            className="text-white/50 transition hover:text-white"
          >
            <FullscreenIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
    </>
  );
}
