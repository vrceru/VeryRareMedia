"use client";

import { useEffect, useState } from "react";

// Real per-account state — an artist is "followed" iff it's a Jellyfin
// favorite (the same generic FavoriteItems endpoint the Watchlist and Liked
// Songs buttons use; Jellyfin doesn't restrict it by item type). Fetches the
// current favorited-artist list once per mount and mirrors it optimistically
// on toggle, the same pattern useTrackFavorite uses for a single item.
export function useFollowedArtists() {
  const [followedIds, setFollowedIds] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/jellyfin/music/favorites/artists")
      .then((res) => (res.ok ? res.json() : { artists: [] }))
      .then((data: { artists: { id: string }[] }) => {
        if (!cancelled) setFollowedIds(data.artists.map((artist) => artist.id));
      })
      .catch(() => {
        if (!cancelled) setFollowedIds([]);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function isFollowing(artistId: string): boolean {
    return followedIds.includes(artistId);
  }

  async function toggleFollow(artistId: string) {
    const nowFollowing = !isFollowing(artistId);

    setFollowedIds((current) =>
      nowFollowing ? [...current, artistId] : current.filter((id) => id !== artistId)
    );

    try {
      const response = await fetch(`/api/jellyfin/favorites/${artistId}`, {
        method: nowFollowing ? "POST" : "DELETE",
      });
      if (!response.ok) throw new Error("Failed to update follow state");
    } catch {
      setFollowedIds((current) =>
        nowFollowing ? current.filter((id) => id !== artistId) : [...current, artistId]
      );
    }
  }

  return { followedIds, isFollowing, toggleFollow, loaded };
}
