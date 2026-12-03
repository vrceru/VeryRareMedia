"use client";

import { useRef, useState } from "react";

// Keep edits by track so changing tracks during a request doesn't move the
// optimistic result or rollback to a different song.
export function useTrackFavorite(trackId: string, initialIsFavorite: boolean | undefined) {
  const [edits, setEdits] = useState<Record<string, boolean>>({});
  const [toggling, setToggling] = useState(false);
  const pending = useRef(false);
  const favorite = edits[trackId] ?? initialIsFavorite ?? false;

  async function toggle() {
    if (!trackId || pending.current) return;
    pending.current = true;
    const next = !favorite;
    const priorEdit = edits[trackId];
    setEdits((previous) => ({ ...previous, [trackId]: next }));
    setToggling(true);

    try {
      const response = await fetch(`/api/jellyfin/favorites/${encodeURIComponent(trackId)}`, {
        method: next ? "POST" : "DELETE",
      });
      if (!response.ok) throw new Error("Failed to update favorite");
    } catch {
      setEdits((previous) => {
        const restored = { ...previous };
        if (priorEdit === undefined) delete restored[trackId];
        else restored[trackId] = priorEdit;
        return restored;
      });
    } finally {
      pending.current = false;
      setToggling(false);
    }
  }

  return { favorite, toggling, toggle };
}
