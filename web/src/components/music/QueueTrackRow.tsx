"use client";

import type { PlayerTrack } from "@/components/music/MusicPlayerContext";
import TrackArt from "@/components/music/TrackArt";
import { ChevronDownIcon, CloseIcon } from "@/components/music/icons";

interface QueueTrackRowProps {
  track: PlayerTrack;
  active?: boolean;
  onPlay: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRemove?: () => void;
  disableMoveUp?: boolean;
  disableMoveDown?: boolean;
}

export default function QueueTrackRow({
  track,
  active,
  onPlay,
  onMoveUp,
  onMoveDown,
  onRemove,
  disableMoveUp,
  disableMoveDown,
}: QueueTrackRowProps) {
  const hasControls = Boolean(onMoveUp || onMoveDown || onRemove);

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
        ${active ? "bg-[#D4AF37]/10" : "hover:bg-white/5"}
      `}
    >
      <button onClick={onPlay} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <TrackArt albumId={track.albumId} title={track.title} className="h-10 w-10 shrink-0 text-[10px]" />

        <div className="min-w-0 flex-1">
          <p className={`truncate text-sm font-medium ${active ? "text-[#D4AF37]" : "text-white"}`}>
            {track.title}
          </p>
          <p className="truncate text-xs text-white/40">{track.artistName ?? "Unknown Artist"}</p>
        </div>
      </button>

      <div className="flex w-14 shrink-0 items-center justify-end">
        <span className={`text-xs text-white/40 ${hasControls ? "group-hover:hidden" : ""}`}>
          {track.duration}
        </span>

        {hasControls && (
          <div className="hidden items-center gap-0.5 group-hover:flex">
            {onMoveUp && (
              <button
                onClick={onMoveUp}
                disabled={disableMoveUp}
                aria-label="Move up in queue"
                title="Move up in queue"
                className="rounded p-0.5 text-white/50 transition hover:text-white disabled:pointer-events-none disabled:opacity-30"
              >
                <ChevronDownIcon className="h-3.5 w-3.5 rotate-180" />
              </button>
            )}

            {onMoveDown && (
              <button
                onClick={onMoveDown}
                disabled={disableMoveDown}
                aria-label="Move down in queue"
                title="Move down in queue"
                className="rounded p-0.5 text-white/50 transition hover:text-white disabled:pointer-events-none disabled:opacity-30"
              >
                <ChevronDownIcon className="h-3.5 w-3.5" />
              </button>
            )}

            {onRemove && (
              <button
                onClick={onRemove}
                aria-label="Remove from queue"
                title="Remove from queue"
                className="rounded p-0.5 text-white/50 transition hover:text-white"
              >
                <CloseIcon className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
