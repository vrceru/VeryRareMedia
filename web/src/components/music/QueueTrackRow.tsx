"use client";

import type { ReactNode } from "react";
import type { PlayerTrack } from "@/components/music/MusicPlayerContext";
import TrackArt from "@/components/music/TrackArt";
import { CloseIcon } from "@/components/music/icons";

interface QueueTrackRowProps {
  track: PlayerTrack;
  active?: boolean;
  onPlay: () => void;
  dragHandle?: ReactNode;
  onRemove?: () => void;
}

export default function QueueTrackRow({
  track,
  active,
  onPlay,
  dragHandle,
  onRemove,
}: QueueTrackRowProps) {
  return (
    <div
      className={`
        group
        flex
        w-full
        items-center
        gap-3
        rounded-lg
        px-3
        py-2.5
        transition
        max-sm:gap-1 max-sm:px-1.5 max-sm:py-1.5
        ${active ? "bg-[#D4AF37]/10" : "hover:bg-white/5"}
      `}
    >
      <button type="button" onClick={onPlay} className="flex min-w-0 flex-1 items-center gap-3 text-left max-sm:min-h-11 max-sm:gap-2">
        <TrackArt albumId={track.albumId} title={track.title} className="h-10 w-10 shrink-0 text-[10px]" />

        <div className="min-w-0 flex-1">
          <p className={`truncate text-sm font-medium ${active ? "text-[#D4AF37]" : "text-white"}`}>
            {track.title}
          </p>
          <p className="truncate text-xs text-white/40 max-sm:text-white/65">{track.artistName ?? "Unknown Artist"}</p>
        </div>
      </button>

      {dragHandle}

      <div className={`relative flex w-8 shrink-0 items-center justify-end ${onRemove ? "max-sm:w-11" : ""}`}>
        <span className={`text-xs text-white/40 ${onRemove ? "group-hover:opacity-0 group-focus-within:opacity-0 pointer-coarse:opacity-0 max-sm:opacity-0" : ""}`}>
          {track.duration}
        </span>

        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove from queue"
            title="Remove from queue"
            className="absolute right-0 rounded p-1 text-white/50 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100 hover:text-white pointer-coarse:opacity-100 max-sm:grid max-sm:size-11 max-sm:place-items-center max-sm:opacity-100"
          >
            <CloseIcon className="h-3 w-3" />
          </button>
        )}
      </div>
    </div>
  );
}
