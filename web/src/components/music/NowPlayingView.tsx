"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { heroBackdropFor } from "@/lib/backdrop";
import { formatTimecode } from "@/lib/playback";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import ProgressBar from "@/components/music/ProgressBar";
import TrackArt from "@/components/music/TrackArt";
import QueueTrackRow from "@/components/music/QueueTrackRow";
import LyricsPanel from "@/components/music/LyricsPanel";
import {
  ChevronDownIcon,
  LyricsIcon,
  PauseIcon,
  PlayIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  SkipNextIcon,
  SkipPreviousIcon,
} from "@/components/music/icons";

export default function NowPlayingView() {
  const {
    currentTrack,
    upNext,
    recentlyPlayed,
    isPlaying,
    shuffle,
    repeatMode,
    isExpanded,
    currentTime,
    duration,
    playbackError,
    togglePlayPause,
    skipNext,
    skipPrev,
    seekTo,
    toggleShuffle,
    cycleRepeat,
    collapsePlayer,
    playTrack,
    queue,
    nowPlayingPanel,
    setNowPlayingPanel,
    moveQueueItem,
    removeFromQueue,
  } = useMusicPlayer();

  useEffect(() => {
    if (!isExpanded) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (nowPlayingPanel) {
          setNowPlayingPanel(null);
        } else {
          collapsePlayer();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded, nowPlayingPanel, collapsePlayer, setNowPlayingPanel]);

  useEffect(() => {
    if (!isExpanded) {
      setNowPlayingPanel(null);
    }
  }, [isExpanded, setNowPlayingPanel]);

  if (!currentTrack) {
    return null;
  }

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <AnimatePresence>
      {isExpanded && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[65] flex flex-col bg-black"
        >
          <div
            style={{ backgroundImage: heroBackdropFor(currentTrack.albumId ?? currentTrack.id) }}
            className="absolute inset-0"
          />
          <div className="absolute inset-0 bg-black/75 backdrop-blur-3xl" />

          <div className="relative flex items-center justify-between px-6 py-5 sm:px-10">
            <button
              onClick={collapsePlayer}
              aria-label="Collapse player"
              title="Collapse player"
              className="
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-full
                text-white/60
                transition
                hover:bg-white/10
                hover:text-white
              "
            >
              <ChevronDownIcon className="h-6 w-6" />
            </button>

            <span className="text-xs font-medium uppercase tracking-wide text-white/40">
              {currentTrack.albumTitle ? "Playing from Album" : "Now Playing"}
            </span>

            <div className="h-9 w-9" />
          </div>

          <div className="relative flex flex-1 items-center justify-center gap-10 overflow-hidden px-6 pb-10 sm:px-12">
            <div className="flex w-full max-w-md flex-col items-center gap-7">
              <TrackArt
                albumId={currentTrack.albumId}
                title={currentTrack.title}
                className="aspect-square w-full max-w-[340px] text-6xl shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
              />

              <div className="w-full text-center">
                <p className="truncate text-2xl font-semibold text-white">{currentTrack.title}</p>
                {(currentTrack.artistName || playbackError) && (
                  <p
                    className={`mt-1 truncate text-base ${playbackError ? "text-red-300" : "text-white/60"}`}
                  >
                    {playbackError ?? currentTrack.artistName}
                  </p>
                )}
              </div>

              <div className="w-full">
                <ProgressBar
                  progress={progressPercent}
                  className="h-1.5"
                  onSeek={(percent) => seekTo((percent / 100) * duration)}
                />
                <div className="mt-1 flex justify-between text-[11px] text-white/40">
                  <span>{formatTimecode(currentTime)}</span>
                  <span>{duration > 0 ? formatTimecode(duration) : currentTrack.duration ?? "0:00"}</span>
                </div>
              </div>

              <div className="flex items-center gap-7">
                <button
                  onClick={toggleShuffle}
                  aria-label="Shuffle"
                  title="Shuffle"
                  aria-pressed={shuffle}
                  className={`transition ${shuffle ? "text-[#D4AF37]" : "text-white/50 hover:text-white"}`}
                >
                  <ShuffleIcon className="h-[18px] w-[18px]" />
                </button>

                <button
                  onClick={skipPrev}
                  aria-label="Previous track"
                  title="Previous track"
                  className="text-white/80 transition hover:text-white"
                >
                  <SkipPreviousIcon className="h-7 w-7" />
                </button>

                <button
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  title={isPlaying ? "Pause" : "Play"}
                  className="
                    flex
                    h-14
                    w-14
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
                    <PauseIcon className="h-6 w-6" />
                  ) : (
                    <PlayIcon className="ml-0.5 h-6 w-6" />
                  )}
                </button>

                <button
                  onClick={skipNext}
                  aria-label="Next track"
                  title="Next track"
                  className="text-white/80 transition hover:text-white"
                >
                  <SkipNextIcon className="h-7 w-7" />
                </button>

                <button
                  onClick={cycleRepeat}
                  aria-label="Repeat"
                  title="Repeat"
                  aria-pressed={repeatMode !== "off"}
                  className={`transition ${repeatMode !== "off" ? "text-[#D4AF37]" : "text-white/50 hover:text-white"}`}
                >
                  <RepeatIcon
                    className="h-[18px] w-[18px]"
                    active={repeatMode === "one" ? "one" : undefined}
                  />
                </button>
              </div>

              <div className="flex items-center gap-6">
                <button
                  onClick={() =>
                    setNowPlayingPanel(nowPlayingPanel === "lyrics" ? null : "lyrics")
                  }
                  aria-label="Lyrics"
                  title="Lyrics"
                  aria-pressed={nowPlayingPanel === "lyrics"}
                  className={`
                    flex
                    items-center
                    gap-2
                    text-xs
                    font-medium
                    transition
                    ${nowPlayingPanel === "lyrics" ? "text-[#D4AF37]" : "text-white/50 hover:text-white"}
                  `}
                >
                  <LyricsIcon className="h-4 w-4" />
                  Lyrics
                </button>

                <button
                  onClick={() =>
                    setNowPlayingPanel(nowPlayingPanel === "upNext" ? null : "upNext")
                  }
                  aria-label="Up Next"
                  title="Up Next"
                  aria-pressed={nowPlayingPanel === "upNext"}
                  className={`
                    flex
                    items-center
                    gap-2
                    text-xs
                    font-medium
                    transition
                    ${nowPlayingPanel === "upNext" ? "text-[#D4AF37]" : "text-white/50 hover:text-white"}
                  `}
                >
                  <QueueIcon className="h-4 w-4" />
                  Up Next
                </button>
              </div>
            </div>

            <AnimatePresence>
              {nowPlayingPanel && (
                <motion.div
                  initial={{ opacity: 0, x: 24, width: 0 }}
                  animate={{ opacity: 1, x: 0, width: 360 }}
                  exit={{ opacity: 0, x: 24, width: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="h-full max-h-[560px] shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black/60 backdrop-blur-2xl"
                >
                  <div className="scrollbar-gold h-full w-[360px] overflow-y-auto p-5">
                    {nowPlayingPanel === "upNext" && (
                      <>
                        {upNext.length > 0 ? (
                          <div className="mb-6">
                            <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-white/40">
                              Next Up
                            </h3>
                            <div className="space-y-1">
                              {upNext.map((track, index) => (
                                <QueueTrackRow
                                  key={`${track.id}-next`}
                                  track={track}
                                  onPlay={() => playTrack(track, queue)}
                                  onMoveUp={() => moveQueueItem(track.id, "up")}
                                  onMoveDown={() => moveQueueItem(track.id, "down")}
                                  onRemove={() => removeFromQueue(track.id)}
                                  disableMoveUp={index === 0}
                                  disableMoveDown={index === upNext.length - 1}
                                />
                              ))}
                            </div>
                          </div>
                        ) : (
                          <p className="px-3 text-sm text-white/40">Nothing queued after this.</p>
                        )}

                        {recentlyPlayed.length > 1 && (
                          <div>
                            <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-white/40">
                              Recently Played
                            </h3>
                            <div className="space-y-1">
                              {recentlyPlayed
                                .filter((track) => track.id !== currentTrack.id)
                                .slice(0, 8)
                                .map((track) => (
                                  <QueueTrackRow
                                    key={`${track.id}-recent`}
                                    track={track}
                                    onPlay={() => playTrack(track, recentlyPlayed)}
                                  />
                                ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {nowPlayingPanel === "lyrics" && (
                      <LyricsPanel
                        track={currentTrack}
                        currentTime={currentTime}
                        duration={duration}
                        onSeek={seekTo}
                      />
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
