"use client";

import { useState } from "react";

// Optimistic toggle against Jellyfin's real FavoriteItems endpoint — the same
// one the Watchlist button uses, since Jellyfin doesn't restrict it by item
// type. Seeded from whatever isFavorite the track was fetched with, and
// re-synced (during render, not an effect — the React-recommended way to
// adjust state when a prop changes) if the caller swaps in a different track.
export function useTrackFavorite(trackId: string, initialIsFavorite: boolean | undefined) {
  const initial = initialIsFavorite ?? false;
  const syncKey = `${trackId}:${initial}`;

  const [favorite, setFavorite] = useState(initial);
  const [syncedKey, setSyncedKey] = useState(syncKey);
  const [toggling, setToggling] = useState(false);

  if (syncKey !== syncedKey) {
    setSyncedKey(syncKey);
    setFavorite(initial);
  }

  async function toggle() {
    if (toggling) return;

    const next = !favorite;
    setFavorite(next);
    setToggling(true);

    try {
      const response = await fetch(`/api/jellyfin/favorites/${trackId}`, {
        method: next ? "POST" : "DELETE",
      });
      if (!response.ok) throw new Error("Failed to update favorite");
    } catch {
      setFavorite(!next);
    } finally {
      setToggling(false);
    }
  }

  return { favorite, toggling, toggle };
}
