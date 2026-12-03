"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { heroBackdropFor } from "@/lib/backdrop";
import { formatTimecode } from "@/lib/playback";
import { lookupMetadata } from "@/lib/lyrics/cleanTitle";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import ListenPartyLauncher from "@/components/music/ListenPartyLauncher";
import ProgressBar from "@/components/music/ProgressBar";
import TrackArt from "@/components/music/TrackArt";
import QueueTrackRow from "@/components/music/QueueTrackRow";
import UpcomingQueue from "@/components/music/UpcomingQueue";
import LyricsPanel from "@/components/music/LyricsPanel";
import MobilePlayerBackdrop from "@/components/music/MobilePlayerBackdrop";
import PlaybackTools from "@/components/music/PlaybackTools";
import StudioPanel from "@/components/music/StudioPanel";
import SpectrumPanel from "@/components/music/SpectrumPanel";
import SpectrumCanvas from "@/components/music/SpectrumCanvas";
import { useSpectrumPreferences } from "@/lib/hooks/useSpectrumPreferences";
import { useTrackFavorite } from "@/components/music/useTrackFavorite";
import {
  ChevronDownIcon,
  HeartIcon,
  LyricsIcon,
  PauseIcon,
  PlayIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  SkipNextIcon,
  SkipPreviousIcon,
  VolumeIcon,
} from "@/components/music/icons";

function StudioIcon({ className }: { className: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}><path d="M6 3v6m0 4v8m6-18v11m0 4v3m6-18v3m0 4v11M3 9h6m0 5h6m0-8h6" /></svg>;
}

function FlowIcon({ className }: { className: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}><path d="M3 17c7 0 7-10 14-10h4M3 7h4c7 0 7 10 14 10" /></svg>;
}

function SpectrumIcon({ className }: { className: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}><path d="M3 11v2m4-6v10m5-14v18m5-14v10m4-6v2" /></svg>;
}

const playerViews = [
  { panel: "lyrics", label: "Lyrics", Icon: LyricsIcon, mobileOnly: false },
  { panel: "studio", label: "Studio", Icon: StudioIcon, mobileOnly: true },
  { panel: "flow", label: "Flow", Icon: FlowIcon, mobileOnly: true },
  { panel: "spectrum", label: "Spectrum", Icon: SpectrumIcon, mobileOnly: false },
  { panel: "upNext", label: "Queue", Icon: QueueIcon, mobileOnly: false },
] as const;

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
    volume,
    isMuted,
    playbackError,
    togglePlayPause,
    skipNext,
    skipPrev,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    collapsePlayer,
    playTrack,
    nowPlayingPanel,
    setNowPlayingPanel,
    spectrumRoom,
  } = useMusicPlayer();
  const { favorite, toggling, toggle } = useTrackFavorite(currentTrack?.id ?? "", currentTrack?.isFavorite);
  const spectrum = useSpectrumPreferences(spectrumRoom);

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
  const mobileTrack = lookupMetadata(currentTrack.title, currentTrack.artistName ?? "");
  const lyricsOpen = nowPlayingPanel === "lyrics";
  const studioOpen = nowPlayingPanel === "studio";
  const hasMobileDock = lyricsOpen || studioOpen;
  const mobileMode = lyricsOpen ? "lyrics" : nowPlayingPanel ? "queue" : "artwork";
  const transportControls = (
    <>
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
    </>
  );
  const timeLabels = (
    <div className="flex justify-between text-[11px] tabular-nums text-white/65">
      <span>{formatTimecode(currentTime)}</span>
      <span>{duration > 0 ? formatTimecode(duration) : currentTrack.duration ?? "0:00"}</span>
    </div>
  );
  const volumeControls = (
    <div className="mx-auto flex min-h-11 w-full max-w-[330px] items-center gap-2">
      <button type="button" onClick={toggleMute} aria-label={isMuted ? "Unmute" : "Mute"} className="grid size-11 shrink-0 place-items-center rounded-full text-white/80 focus-visible:outline-2">
        <VolumeIcon className="size-5" muted={isMuted || volume === 0} />
      </button>
      <input
        type="range"
        min={0}
        max={100}
        value={isMuted ? 0 : volume}
        onChange={(event) => setVolume(event.currentTarget.valueAsNumber)}
        aria-label="Volume"
        aria-valuetext={`${isMuted ? 0 : volume} percent`}
        className="h-6 min-w-0 flex-1 accent-[#F3C969]"
      />
    </div>
  );
  const mobileDock = (
    <div className="shrink-0 space-y-1 border-t border-white/15 bg-black/10 px-4 pt-2 pb-2 sm:hidden">
      <input type="range" min={0} max={duration || 1} step={0.1} value={Math.min(currentTime, duration || 1)} disabled={duration <= 0} aria-label="Seek in track" aria-valuetext={formatTimecode(currentTime)} onChange={(event) => seekTo(event.currentTarget.valueAsNumber)} className="block h-6 w-full accent-[#F3C969]" />
      {timeLabels}
      <div className="mx-auto grid max-w-[330px] grid-cols-5 place-items-center [&>button:not(:nth-child(3))]:grid [&>button:not(:nth-child(3))]:size-11 [&>button:not(:nth-child(3))]:place-items-center">
        {transportControls}
      </div>
      {volumeControls}
    </div>
  );

  return (
    <AnimatePresence>
      {isExpanded && (nowPlayingPanel === "spectrum" ? (
        <SpectrumPanel key="spectrum" preferences={spectrum} onExit={() => setNowPlayingPanel(null)} />
      ) : (
        <motion.div
          key="now-playing"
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
          <MobilePlayerBackdrop albumId={currentTrack.albumId} trackId={currentTrack.id} mode={mobileMode} />
          {lyricsOpen && spectrum.settings.withLyrics && spectrum.settings.enabled && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-35">
              <SpectrumCanvas settings={spectrum.effectiveSettings} subdued />
            </div>
          )}

          <div className="relative flex shrink-0 items-center justify-between px-6 py-5 sm:px-10 max-sm:pt-[max(1rem,env(safe-area-inset-top))]">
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

            <span className="min-w-0 truncate text-xs font-medium uppercase tracking-wide text-white/40 max-sm:mx-3 max-sm:text-white/70">
              <span className="max-sm:hidden">{currentTrack.albumTitle ? "Playing from Album" : "Now Playing"}</span>
              <span className="sm:hidden">{currentTrack.albumTitle || "Now Playing"}</span>
            </span>

            <div className="h-9 w-9 hud:hidden" />
            <ListenPartyLauncher
              playerButton
              onNavigate={collapsePlayer}
              hudTriggerClassName="hidden size-11 shrink-0 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hud:flex"
            />
          </div>

          <div className={`relative flex min-h-0 flex-1 items-center justify-center gap-10 overflow-hidden px-6 pb-10 sm:px-12 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)] max-sm:[align-content:safe_center] max-sm:justify-items-center max-sm:gap-3 max-sm:py-3 max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:overflow-y-auto max-sm:[--player-stage:min(39dvh,calc(100dvw-3rem),340px)] ${hasMobileDock ? "max-sm:px-2 max-sm:grid-rows-[minmax(21rem,1fr)_auto]" : ""}`}>
            <div className="flex w-full max-w-md flex-col items-center gap-7 max-sm:contents">
              <TrackArt
                albumId={currentTrack.albumId}
                title={currentTrack.title}
                className={`aspect-square w-full max-w-[340px] text-6xl shadow-[0_30px_80px_rgba(0,0,0,0.6)] max-sm:col-start-1 max-sm:row-start-1 max-sm:w-[var(--player-stage)] max-sm:rounded-2xl max-sm:border-white/20 max-sm:shadow-[0_12px_52px_#000b] max-sm:transition-opacity max-sm:duration-250 motion-reduce:transition-none ${hasMobileDock ? "max-sm:hidden" : nowPlayingPanel ? "max-sm:pointer-events-none max-sm:opacity-0" : "max-sm:opacity-100"}`}
              />

              <div className={`w-full text-center max-sm:col-start-1 max-sm:row-start-3 ${hasMobileDock ? "max-sm:hidden" : ""}`}>
                <p className="truncate text-2xl font-semibold text-white max-sm:line-clamp-2 max-sm:text-xl max-sm:wrap-break-word max-sm:whitespace-normal">
                  <span className="sm:hidden">{mobileTrack.title}</span>
                  <span className="max-sm:hidden">{currentTrack.title}</span>
                </p>
                {(currentTrack.artistName || playbackError) && (
                  <p
                    className={`mt-1 truncate text-base ${playbackError ? "text-red-300" : "text-white/60"}`}
                  >
                    {playbackError ?? currentTrack.artistName}
                  </p>
                )}
              </div>

              <div className={`w-full max-sm:col-start-1 max-sm:row-start-2 ${hasMobileDock ? "max-sm:hidden" : ""}`}>
                <ProgressBar progress={progressPercent} className="h-1.5" onSeek={(percent) => seekTo((percent / 100) * duration)} />
                <div className="mt-1">{timeLabels}</div>
              </div>

              <div className={`flex items-center justify-center gap-7 max-sm:col-start-1 max-sm:row-start-4 max-sm:grid max-sm:w-full max-sm:max-w-[330px] max-sm:grid-cols-5 max-sm:place-items-center max-sm:gap-0 max-sm:[&>button:not(:nth-child(3))]:grid max-sm:[&>button:not(:nth-child(3))]:size-11 max-sm:[&>button:not(:nth-child(3))]:place-items-center ${hasMobileDock ? "max-sm:hidden" : ""}`}>
                {transportControls}
              </div>

              {!hasMobileDock && <div className="col-start-1 row-start-5 w-full max-w-[340px] sm:hidden">{volumeControls}</div>}

              <div role="group" aria-label="Player views" className={`flex items-center gap-6 max-sm:col-start-1 max-sm:grid max-sm:w-full max-sm:grid-cols-5 max-sm:gap-0.5 max-sm:rounded-2xl max-sm:border max-sm:border-white/15 max-sm:bg-white/8 max-sm:p-1 max-sm:backdrop-blur-lg ${hasMobileDock ? "max-sm:row-start-2 max-sm:max-w-[460px]" : "max-sm:row-start-6 max-sm:max-w-[420px]"}`}>
                {playerViews.map(({ panel, label, Icon, mobileOnly }) => (
                  <button
                    key={panel}
                    type="button"
                    onClick={() => setNowPlayingPanel(nowPlayingPanel === panel ? null : panel)}
                    aria-pressed={nowPlayingPanel === panel}
                    className={`flex min-w-0 items-center gap-2 rounded-xl text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-[#F3C969] max-sm:min-h-12 max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:text-[10px] ${mobileOnly ? "sm:hidden" : ""} ${nowPlayingPanel === panel ? "text-[#F3C969] max-sm:bg-[#D4AF37]/15" : "text-white/70 hover:text-white"}`}
                  >
                    <Icon className="size-4 shrink-0" />
                    {panel === "upNext" ? <><span className="sm:hidden">Queue</span><span className="max-sm:hidden">Up Next</span></> : label}
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence>
              {nowPlayingPanel && (
                <motion.div
                  initial={{ opacity: 0, x: 24, width: 0 }}
                  animate={{ opacity: 1, x: 0, width: 360 }}
                  exit={{ opacity: 0, x: 24, width: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className={`max-sm:col-start-1 max-sm:row-start-1 max-sm:z-10 max-sm:w-full! max-sm:transform-none! h-full max-h-[560px] shrink-0 overflow-hidden ${lyricsOpen ? "max-sm:min-h-0 max-sm:max-h-none max-sm:max-w-[460px] max-sm:self-stretch max-sm:rounded-3xl max-sm:border max-sm:border-white/30 max-sm:bg-black/12 max-sm:shadow-[0_20px_50px_#0006] max-sm:backdrop-blur-[3px] sm:[mask-image:linear-gradient(to_bottom,transparent,black_6%,black_94%,transparent)]" : studioOpen ? "rounded-2xl border border-white/15 bg-[#191716]/95 max-sm:min-h-0 max-sm:max-h-none max-sm:max-w-[460px] max-sm:self-stretch max-sm:rounded-3xl" : "rounded-2xl border border-white/10 bg-black/60 backdrop-blur-2xl max-sm:h-[clamp(12rem,52dvh,34rem)] max-sm:border-white/15 max-sm:bg-black/35 max-sm:backdrop-blur-md"}`}
                >
                  <motion.div layoutScroll className={`h-full w-[360px] max-sm:w-full ${hasMobileDock ? "overflow-hidden max-sm:flex max-sm:flex-col" : "scrollbar-gold overflow-y-auto p-5 max-sm:overscroll-contain max-sm:p-4"}`}>
                    {nowPlayingPanel === "upNext" && (
                      <>
                        <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/9 p-2.5 sm:hidden">
                          <TrackArt albumId={currentTrack.albumId} title={mobileTrack.title} className="size-12 shrink-0 text-xs" />
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold tracking-widest text-[#F3C969] uppercase">Now Playing</p>
                            <p className="truncate text-sm font-semibold text-white">{mobileTrack.title}</p>
                            {mobileTrack.artist && <p className="truncate text-xs text-white/65">{mobileTrack.artist}</p>}
                          </div>
                        </div>
                        {upNext.length > 0 ? (
                          <div className="mb-6">
                            <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-white/40 max-sm:text-white/75">
                              Next Up
                            </h3>
                            <UpcomingQueue />
                          </div>
                        ) : (
                          <UpcomingQueue />
                        )}

                        {recentlyPlayed.length > 1 && (
                          <div>
                            <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-white/40 max-sm:text-white/75">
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

                    {lyricsOpen && (
                      <>
                        <div className="flex shrink-0 items-center gap-3 px-4 pt-4 pb-2 sm:hidden">
                          <TrackArt albumId={currentTrack.albumId} title={mobileTrack.title} className="size-11 shrink-0 text-xs" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-white">{mobileTrack.title}</p>
                            <p className={`truncate text-xs ${playbackError ? "text-red-300" : "text-white/70"}`}>{playbackError ?? mobileTrack.artist}</p>
                          </div>
                          <button type="button" onClick={toggle} disabled={toggling} aria-label="Favorite track" aria-pressed={favorite} className={`grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 ${favorite ? "text-[#F3C969]" : "text-white/80"}`}>
                            <HeartIcon className="size-5" filled={favorite} />
                          </button>
                        </div>
                        <div className="h-full min-h-0 max-sm:h-auto max-sm:flex-1 max-sm:[mask-image:linear-gradient(to_bottom,transparent,black_8%,black_92%,transparent)]">
                          <LyricsPanel track={currentTrack} currentTime={currentTime} onSeek={seekTo} />
                        </div>
                        {mobileDock}
                      </>
                    )}
                    {studioOpen && (
                      <>
                        <div className="scrollbar-gold h-full overflow-y-auto p-5 max-sm:h-auto max-sm:min-h-0 max-sm:flex-1 max-sm:overscroll-contain max-sm:p-4">
                          <StudioPanel />
                        </div>
                        {mobileDock}
                      </>
                    )}
                    {nowPlayingPanel === "flow" && <PlaybackTools />}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      ))}
    </AnimatePresence>
  );
}
