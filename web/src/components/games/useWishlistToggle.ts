"use client";

import { useState } from "react";

// Optimistic toggle against this app's own per-account wishlist store (see
// src/lib/games/wishlist.ts). Mirrors src/components/music/useTrackFavorite.ts
// exactly, including the render-time syncKey/syncedKey resync (the
// React-recommended way to adjust state when a prop changes, instead of an
// effect) so navigating between two games' detail pages doesn't show a stale
// wishlist state.
export function useWishlistToggle(gameId: string, initialWishlisted: boolean | undefined) {
  const initial = initialWishlisted ?? false;
  const syncKey = `${gameId}:${initial}`;

  const [wishlisted, setWishlisted] = useState(initial);
  const [syncedKey, setSyncedKey] = useState(syncKey);
  const [toggling, setToggling] = useState(false);

  if (syncKey !== syncedKey) {
    setSyncedKey(syncKey);
    setWishlisted(initial);
  }

  async function toggle() {
    if (toggling) return;

    const next = !wishlisted;
    setWishlisted(next);
    setToggling(true);

    try {
      const response = await fetch(`/api/games/${gameId}/wishlist`, {
        method: next ? "POST" : "DELETE",
      });
      if (!response.ok) throw new Error("Failed to update wishlist");
    } catch {
      setWishlisted(!next);
    } finally {
      setToggling(false);
    }
  }

  return { wishlisted, toggling, toggle };
}
