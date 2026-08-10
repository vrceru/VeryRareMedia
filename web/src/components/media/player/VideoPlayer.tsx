"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useJellyfinPlayer } from "@/lib/hooks/useJellyfinPlayer";
import { useWatchParty } from "@/lib/hooks/useWatchParty";
import WatchPartyPanel from "@/components/media/player/WatchPartyPanel";
import PlayerControls from "@/components/media/player/PlayerControls";
import type { AudioTrackOption, IntroWindow, SubtitleTrackOption } from "@/lib/playback";

const SEEK_STEP_SECONDS = 10;

interface VideoPlayerProps {
  itemId: string;
  title: string;
  subtitle?: string;
  backHref: string;
  startPositionSeconds?: number;
  currentUserId: string;
  introWindow?: IntroWindow | null;
  previousEpisodeId?: string | null;
  nextEpisodeId?: string | null;
}

function AudioTrackMenu({
  tracks,
  selectedIndex,
  onSelect,
}: {
  tracks: AudioTrackOption[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  // Only meaningfully "dub toggling" when there's more than one option —
  // most files only have a single audio track.
  if (tracks.length < 2) return null;

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        onClick={() => setOpen((value) => !value)}
        aria-label="Audio track"
        title="Audio track"
        aria-expanded={open}
        className="
          flex
          h-9
          w-9
          shrink-0
          items-center
          justify-center
          rounded-full
          border
          border-white/10
          bg-white/5
          text-white/70
          transition
          hover:border-[#D4AF37]/50
          hover:text-white
        "
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path
            d="M11 5 6 9H3v6h3l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M18 6a9 9 0 0 1 0 12"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          className="
            absolute
            right-0
            top-11
            z-10
            w-52
            rounded-2xl
            border
            border-white/10
            bg-black/95
            p-1.5
            shadow-[0_20px_60px_rgba(0,0,0,0.6)]
            backdrop-blur-2xl
          "
        >
          {tracks.map((track) => (
            <button
              key={track.index}
              onClick={() => {
                onSelect(track.index);
                setOpen(false);
              }}
              className={`
                flex
                w-full
                items-center
                justify-between
                gap-2
                rounded-lg
                px-3
                py-2
                text-left
                text-xs
                transition
                ${
                  track.index === selectedIndex
                    ? "bg-[#D4AF37]/10 text-[#D4AF37]"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                }
              `}
            >
              {track.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Index into the `subtitleTracks` array (matches the render order of the
// <track> children below, and so video.textTracks[i] one-to-one) rather than
// the track's own Jellyfin stream index — null means "off."
function SubtitleTrackMenu({
  tracks,
  selectedArrayIndex,
  onSelect,
}: {
  tracks: SubtitleTrackOption[];
  selectedArrayIndex: number | null;
  onSelect: (arrayIndex: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  if (tracks.length === 0) return null;

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        onClick={() => setOpen((value) => !value)}
        aria-label="Subtitles"
        title="Subtitles"
        aria-expanded={open}
        className="
          flex
          h-9
          w-9
          shrink-0
          items-center
          justify-center
          rounded-full
          border
          border-white/10
          bg-white/5
          text-white/70
          transition
          hover:border-[#D4AF37]/50
          hover:text-white
        "
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M7 14h3M12 14h5M7 10.5h10" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div
          className="
            absolute
            right-0
            top-11
            z-10
            w-52
            rounded-2xl
            border
            border-white/10
            bg-black/95
            p-1.5
            shadow-[0_20px_60px_rgba(0,0,0,0.6)]
            backdrop-blur-2xl
          "
        >
          <button
            onClick={() => {
              onSelect(null);
              setOpen(false);
            }}
            className={`
              flex
              w-full
              items-center
              justify-between
              gap-2
              rounded-lg
              px-3
              py-2
              text-left
              text-xs
              transition
              ${
                selectedArrayIndex === null
                  ? "bg-[#D4AF37]/10 text-[#D4AF37]"
                  : "text-white/70 hover:bg-white/5 hover:text-white"
              }
            `}
          >
            Off
          </button>

          {tracks.map((track, index) => (
            <button
              key={track.index}
              onClick={() => {
                onSelect(index);
                setOpen(false);
              }}
              className={`
                flex
                w-full
                items-center
                justify-between
                gap-2
                rounded-lg
                px-3
                py-2
                text-left
                text-xs
                transition
                ${
                  index === selectedArrayIndex
                    ? "bg-[#D4AF37]/10 text-[#D4AF37]"
                    : "text-white/70 hover:bg-white/5 hover:text-white"
                }
              `}
            >
              {track.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function HeaderIconButton({
  href,
  onClick,
  label,
  children,
}: {
  href?: string;
  onClick?: () => void;
  label: string;
  children: React.ReactNode;
}) {
  const className = `
    flex
    h-9
    w-9
    shrink-0
    items-center
    justify-center
    rounded-full
    border
    border-white/10
    bg-white/5
    text-white/70
    transition
    hover:border-[#D4AF37]/50
    hover:text-white
  `;

  if (href) {
    return (
      <Link href={href} aria-label={label} title={label} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <button onClick={onClick} aria-label={label} title={label} className={className}>
      {children}
    </button>
  );
}

export default function VideoPlayer({
  itemId,
  title,
  subtitle,
  backHref,
  startPositionSeconds = 0,
  currentUserId,
  introWindow = null,
  previousEpisodeId = null,
  nextEpisodeId = null,
}: VideoPlayerProps) {
  const roomCode = useSearchParams().get("party");
  const {
    videoRef,
    status,
    errorMessage,
    audioTracks,
    selectedAudioIndex,
    subtitleTracks,
    trickplay,
    play,
    pause,
    seekTo,
    switchAudioTrack,
  } = useJellyfinPlayer(itemId, startPositionSeconds);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const watchParty = useWatchParty({
    roomCode,
    playerReady: status === "ready",
    videoRef,
    play,
    pause,
    seekTo,
  });

  const [showSkipIntro, setShowSkipIntro] = useState(false);
  const [selectedSubtitleIndex, setSelectedSubtitleIndex] = useState<number | null>(null);

  // The <track> elements below carry no built-in UI (that lived in the now-
  // hidden native controls) — video.textTracks[i] lines up one-to-one with
  // subtitleTracks[i] by render order, so this is the only way to actually
  // turn a subtitle track on or off.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    for (let i = 0; i < video.textTracks.length; i += 1) {
      video.textTracks[i].mode = i === selectedSubtitleIndex ? "showing" : "disabled";
    }
  }, [videoRef, selectedSubtitleIndex, subtitleTracks]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !introWindow) return;

    function onTimeUpdate() {
      const current = video!.currentTime;
      setShowSkipIntro(current >= introWindow!.startSeconds && current < introWindow!.endSeconds);
    }

    video.addEventListener("timeupdate", onTimeUpdate);
    return () => video.removeEventListener("timeupdate", onTimeUpdate);
  }, [videoRef, introWindow]);

  function skipIntro() {
    if (introWindow) seekTo(introWindow.endSeconds);
    setShowSkipIntro(false);
  }

  function seekBy(deltaSeconds: number) {
    const video = videoRef.current;
    if (!video) return;
    seekTo(video.currentTime + deltaSeconds);
  }

  const episodeQuery = `?from=${encodeURIComponent(backHref)}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <header className="flex items-center gap-4 border-b border-white/10 px-6 py-4">
        <HeaderIconButton href={backHref} label="Back">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </HeaderIconButton>

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold text-white">{title}</h1>
          {subtitle && <p className="truncate text-xs text-white/50">{subtitle}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {previousEpisodeId && (
            <HeaderIconButton href={`/watch/${previousEpisodeId}${episodeQuery}`} label="Previous episode">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path d="M19 20 9 12l10-8v16Z" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5 19V5" strokeLinecap="round" />
              </svg>
            </HeaderIconButton>
          )}

          <HeaderIconButton onClick={() => seekBy(-SEEK_STEP_SECONDS)} label={`Back ${SEEK_STEP_SECONDS}s`}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path
                d="M9 5 4 9.5 9 14M4 9.5h9a6 6 0 1 1 0 12H8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </HeaderIconButton>

          <HeaderIconButton onClick={() => seekBy(SEEK_STEP_SECONDS)} label={`Forward ${SEEK_STEP_SECONDS}s`}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path
                d="m15 5 5 4.5-5 4.5M20 9.5h-9a6 6 0 1 0 0 12h5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </HeaderIconButton>

          {nextEpisodeId && (
            <HeaderIconButton href={`/watch/${nextEpisodeId}${episodeQuery}`} label="Next episode">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path d="M5 20l10-8L5 4v16Z" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M19 19V5" strokeLinecap="round" />
              </svg>
            </HeaderIconButton>
          )}

          <SubtitleTrackMenu
            tracks={subtitleTracks}
            selectedArrayIndex={selectedSubtitleIndex}
            onSelect={setSelectedSubtitleIndex}
          />

          <AudioTrackMenu tracks={audioTracks} selectedIndex={selectedAudioIndex} onSelect={switchAudioTrack} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div ref={playerContainerRef} className="relative flex min-w-0 flex-1 items-center justify-center">
          {/* Kept mounted through every state — the hook attaches the stream to it. */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            onClick={() => (videoRef.current?.paused ? play() : pause())}
            className={`h-full w-full ${status === "ready" ? "" : "invisible"}`}
          >
            {subtitleTracks.map((track) => (
              <track
                key={track.index}
                kind="subtitles"
                src={track.url}
                srcLang={track.language ?? undefined}
                label={track.title}
              />
            ))}
          </video>

          {status === "ready" && (
            <PlayerControls videoRef={videoRef} containerRef={playerContainerRef} trickplay={trickplay} />
          )}

          {status === "loading" && (
            <p className="absolute text-sm text-white/50">Starting stream…</p>
          )}

          {status === "error" && (
            <div className="absolute max-w-md px-6 text-center">
              <p className="text-sm text-red-300">{errorMessage}</p>
              <Link
                href={backHref}
                className="mt-4 inline-block text-sm font-medium text-[#D4AF37] hover:underline"
              >
                Go back
              </Link>
            </div>
          )}

          {status === "ready" && showSkipIntro && (
            <button
              onClick={skipIntro}
              className="
                absolute
                bottom-20
                right-6
                rounded-full
                border
                border-[#D4AF37]/50
                bg-black/80
                px-5
                py-2.5
                text-sm
                font-semibold
                text-white
                backdrop-blur-md
                transition
                hover:bg-black/95
              "
            >
              Skip Intro
            </button>
          )}
        </div>

        {watchParty.isActive && (
          <WatchPartyPanel
            roomCode={roomCode ?? ""}
            connectionStatus={watchParty.connectionStatus}
            participants={watchParty.participants}
            chatLog={watchParty.chatLog}
            onSendChat={watchParty.sendChat}
            currentUserId={currentUserId}
          />
        )}
      </div>
    </div>
  );
}
