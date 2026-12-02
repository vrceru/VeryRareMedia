"use client";

import { Reorder, useDragControls } from "framer-motion";
import type { KeyboardEvent } from "react";
import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import QueueTrackRow from "@/components/music/QueueTrackRow";

interface UpcomingRowProps {
  entry: number;
  track: PlayerTrack;
  index: number;
  count: number;
  onKeyboardMove: (from: number, to: number) => void;
  onPlay: () => void;
  onRemove: () => void;
}

function UpcomingRow({ entry, track, index, count, onKeyboardMove, onPlay, onRemove }: UpcomingRowProps) {
  const controls = useDragControls();

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const destination = index + (event.key === "ArrowUp" ? -1 : 1);
    if (destination >= 0 && destination < count) onKeyboardMove(index, destination);
  }

  return (
    <Reorder.Item
      value={entry}
      dragListener={false}
      dragControls={controls}
      dragMomentum={false}
      layout="position"
      className="relative"
      whileDrag={{ backgroundColor: "#171410", borderRadius: 8 }}
    >
      <QueueTrackRow
        track={track}
        onPlay={onPlay}
        onRemove={onRemove}
        dragHandle={count > 1 ? (
          <button
            type="button"
            aria-label={`Reorder ${track.title}, position ${index + 1} of ${count}. Use Up or Down arrow keys.`}
            title="Drag to reorder"
            onPointerDown={(event) => {
              if (event.button === 0 && event.isPrimary) controls.start(event);
            }}
            onKeyDown={handleKeyDown}
            className="grid min-h-8 min-w-8 shrink-0 touch-none cursor-grab select-none place-items-center rounded text-white/45 hover:text-[#D4AF37] focus-visible:text-[#D4AF37] active:cursor-grabbing max-sm:min-h-11 max-sm:min-w-11"
          >
            <svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor" className="size-4">
              <path d="M3 4h10v1.5H3zm0 3.25h10v1.5H3zm0 3.25h10V12H3z" />
            </svg>
          </button>
        ) : undefined}
      />
    </Reorder.Item>
  );
}

export default function UpcomingQueue() {
  const { upNext, queueSelection, playUpcoming, reorderUpcoming, removeFromQueue } = useMusicPlayer();
  if (upNext.length === 0) {
    return <p className="px-3 text-sm text-white/40">Nothing queued after this.</p>;
  }

  const entries = upNext.map(({ entry }) => entry);

  function moveWithKeyboard(from: number, to: number) {
    const next = [...entries];
    [next[from], next[to]] = [next[to], next[from]];
    reorderUpcoming(next);
  }

  return (
    <Reorder.Group
      key={queueSelection}
      axis="y"
      values={entries}
      onReorder={reorderUpcoming}
      aria-label="Upcoming tracks"
      className="space-y-1"
    >
      {upNext.map(({ entry, track }, index) => (
        <UpcomingRow
          key={entry}
          entry={entry}
          track={track}
          index={index}
          count={upNext.length}
          onKeyboardMove={moveWithKeyboard}
          onPlay={() => playUpcoming(index)}
          onRemove={() => removeFromQueue(index)}
        />
      ))}
    </Reorder.Group>
  );
}
