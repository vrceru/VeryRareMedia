"use client";

import { useState } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import CurrentTrackLikeButton from "@/components/music/CurrentTrackLikeButton";
import TrackArt from "@/components/music/TrackArt";
import { CloseIcon, MiniPlayerIcon, PauseIcon, PlayIcon, SkipNextIcon, SkipPreviousIcon } from "@/components/music/icons";

export default function MiniPlayerPipContent({ onClose }: { onClose: () => void }) {
  const { currentTrack, isPlaying, togglePlayPause, skipNext, skipPrev } = useMusicPlayer();
  const [collapsed, setCollapsed] = useState(false);

  if (!currentTrack) {
    return null;
  }

  return (
    <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-black p-4 text-white">
      <TrackArt
        albumId={currentTrack.albumId}
        title={currentTrack.title}
        className={`shrink-0 transition-all ${collapsed ? "h-16 w-16 text-lg" : "h-24 w-24 text-2xl"}`}
      />

      {!collapsed && (
        <div className="w-full max-w-[240px] text-center">
          <p className="truncate text-sm font-medium text-white">{currentTrack.title}</p>
          <p className="truncate text-xs text-white/50">{currentTrack.artistName ?? "Unknown Artist"}</p>
        </div>
      )}

      <div className="flex items-center gap-5">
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
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-black transition hover:bg-white/90"
        >
          {isPlaying ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="ml-0.5 h-4 w-4" />}
        </button>

        <button
          onClick={skipNext}
          aria-label="Next track"
          title="Next track"
          className="text-white/70 transition hover:text-white"
        >
          <SkipNextIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="absolute right-2 top-2 flex items-center gap-1">
        <CurrentTrackLikeButton className="size-7" iconClassName="size-4" />
        <button
          onClick={() => setCollapsed((current) => !current)}
          aria-label={collapsed ? "Expand" : "Minimize"}
          title={collapsed ? "Expand" : "Minimize"}
          className="flex h-6 w-6 items-center justify-center rounded text-white/40 transition hover:text-white"
        >
          <MiniPlayerIcon className="h-3.5 w-3.5" />
        </button>

        <button
          onClick={onClose}
          aria-label="Close mini player"
          title="Close mini player"
          className="flex h-6 w-6 items-center justify-center rounded text-white/40 transition hover:text-white"
        >
          <CloseIcon className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}
