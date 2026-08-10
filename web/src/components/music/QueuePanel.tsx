"use client";

import { useState } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { CloseIcon } from "@/components/music/icons";
import QueueTrackRow from "@/components/music/QueueTrackRow";

type QueueTab = "queue" | "recent";

export default function QueuePanel() {
  const {
    isQueueOpen,
    closeQueue,
    currentTrack,
    upNext,
    recentlyPlayed,
    queue,
    playTrack,
    moveQueueItem,
    removeFromQueue,
  } = useMusicPlayer();
  const [tab, setTab] = useState<QueueTab>("queue");

  if (!isQueueOpen) {
    return null;
  }

  return (
    <aside
      className="
        flex
        h-full
        w-80
        shrink-0
        flex-col
        rounded-2xl
        border
        border-white/10
        bg-black/20
      "
    >
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex gap-4">
          <button
            onClick={() => setTab("queue")}
            title="Queue"
            className={`text-sm font-medium transition ${tab === "queue" ? "text-white" : "text-white/40 hover:text-white"}`}
          >
            Queue
          </button>

          <button
            onClick={() => setTab("recent")}
            title="Recently Played"
            className={`text-sm font-medium transition ${tab === "recent" ? "text-white" : "text-white/40 hover:text-white"}`}
          >
            Recently Played
          </button>
        </div>

        <button
          onClick={closeQueue}
          aria-label="Close queue"
          title="Close queue"
          className="text-white/50 transition hover:text-white"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="scrollbar-gold min-h-0 flex-1 overflow-y-auto p-3">
        {tab === "queue" ? (
          <>
            {currentTrack && (
              <div className="mb-4">
                <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-white/40">
                  Now Playing
                </h3>
                <QueueTrackRow track={currentTrack} active onPlay={() => {}} />
              </div>
            )}

            <div>
              <h3 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wide text-white/40">
                Next Up
              </h3>

              {upNext.length > 0 ? (
                <div className="space-y-1">
                  {upNext.map((track, index) => (
                    <QueueTrackRow
                      key={track.id}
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
              ) : (
                <p className="px-3 text-sm text-white/40">Nothing queued after this.</p>
              )}
            </div>
          </>
        ) : recentlyPlayed.length > 0 ? (
          <div className="space-y-1">
            {recentlyPlayed.map((track) => (
              <QueueTrackRow key={track.id} track={track} onPlay={() => playTrack(track, recentlyPlayed)} />
            ))}
          </div>
        ) : (
          <p className="px-3 text-sm text-white/40">Nothing played yet.</p>
        )}
      </div>
    </aside>
  );
}
