"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import CurrentTrackLikeButton from "@/components/music/CurrentTrackLikeButton";
import { CloseIcon, PauseIcon, PlayIcon, SkipNextIcon, SkipPreviousIcon } from "@/components/music/icons";
import SpectrumCanvas from "@/components/music/SpectrumCanvas";
import SpectrumSettingsSheet from "@/components/music/SpectrumSettingsSheet";
import type { useSpectrumPreferences } from "@/lib/hooks/useSpectrumPreferences";
import { formatTimecode } from "@/lib/playback";

type Preferences = ReturnType<typeof useSpectrumPreferences>;
const controlClass = "grid size-11 shrink-0 place-items-center rounded-full border border-white/15 bg-black/35 text-white backdrop-blur-xl focus-visible:outline-2 focus-visible:outline-[#EBC68A]";

export default function SpectrumPanel({ preferences, onExit }: { preferences: Preferences; onExit: () => void }) {
  const { currentTrack, isPlaying, togglePlayPause, skipPrev, skipNext, currentTime, duration, seekTo } = useMusicPlayer();
  const reduce = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [signal, setSignal] = useState("off");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const revealing = useCallback(() => {
    setVisible(true);
    clearTimeout(timer.current);
    if (isPlaying && !settingsOpen) timer.current = setTimeout(() => setVisible(false), 3200);
  }, [isPlaying, settingsOpen]);

  useEffect(() => {
    timer.current = isPlaying && !settingsOpen ? setTimeout(() => setVisible(false), 3200) : undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Tab" || event.key === "ArrowUp" || event.key === "ArrowDown") revealing();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("keydown", onKey);
    };
  }, [isPlaying, revealing, settingsOpen]);

  function closeSettings() {
    setSettingsOpen(false);
    revealing();
    requestAnimationFrame(() => settingsButton.current?.focus());
  }

  const coverId = currentTrack?.albumId ?? currentTrack?.id;
  const showControls = visible || settingsOpen || !isPlaying;

  return (
    <motion.div key="spectrum" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      transition={{ duration: reduce || preferences.settings.reducedMotion ? 0 : 0.28 }}
      onPointerMove={revealing} onPointerDown={revealing}
      data-player-overlay=""
      className="fixed inset-0 z-[65] overflow-hidden overscroll-none bg-[#080710] text-white">
      {coverId && (
        <div aria-hidden="true" className="pointer-events-none absolute -inset-6 scale-110 bg-cover bg-center opacity-45 blur-2xl"
          style={{ backgroundImage: `url(/api/jellyfin/image/${encodeURIComponent(coverId)})` }} />
      )}
      <SpectrumCanvas settings={preferences.effectiveSettings} onSignal={setSignal} />
      <div inert={!showControls} aria-hidden={!showControls}
        className={`pointer-events-none absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none ${showControls ? "opacity-100" : "opacity-0"}`}>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 bg-linear-to-b from-black/55 to-transparent px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-6">
          <button type="button" onClick={onExit} aria-label="Back to player" className={`pointer-events-auto ${controlClass}`}><CloseIcon className="size-5" /></button>
          <div className="pointer-events-auto flex items-center gap-2">
            <CurrentTrackLikeButton className={controlClass} />
            <button ref={settingsButton} type="button" onClick={() => setSettingsOpen(true)} aria-label="Spectrum settings" className={`${controlClass} ${process.env.NODE_ENV === "development" ? "mr-12" : ""}`}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-7 2v4" /></svg>
            </button>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex justify-center px-4">
          <div className="pointer-events-auto w-full max-w-[390px] rounded-3xl border border-white/15 bg-black/38 px-4 py-2.5 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{currentTrack?.title}</p>
                {currentTrack?.artistName && <p className="truncate text-xs text-white/65">{currentTrack.artistName}</p>}
              </div>
              <div className="flex shrink-0 items-center">
                <button type="button" onClick={skipPrev} aria-label="Previous track" className="grid size-10 place-items-center"><SkipPreviousIcon className="size-5" /></button>
                <button type="button" onClick={togglePlayPause} aria-label={isPlaying ? "Pause" : "Play"} className="grid size-11 place-items-center rounded-full bg-white text-black">{isPlaying ? <PauseIcon className="size-5" /> : <PlayIcon className="size-5" />}</button>
                <button type="button" onClick={skipNext} aria-label="Next track" className="grid size-10 place-items-center"><SkipNextIcon className="size-5" /></button>
              </div>
            </div>
            <input aria-label="Seek in track" aria-valuetext={formatTimecode(currentTime)} type="range" min={0} max={duration || 1} step={0.1} value={Math.min(currentTime, duration || 1)}
              disabled={duration <= 0} onChange={(event) => seekTo(event.currentTarget.valueAsNumber)} className="mt-1 block h-6 w-full accent-[#EBC68A]" />
          </div>
        </div>
      </div>
      {settingsOpen && <SpectrumSettingsSheet {...preferences} signal={signal} onClose={closeSettings} />}
    </motion.div>
  );
}
