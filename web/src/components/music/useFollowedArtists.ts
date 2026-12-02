"use client";

import { useEffect, useState } from "react";
import { useMusicLibrary } from "@/lib/hooks/useMusicLibrary";

const CHANGE_EVENT = "music-artist-follow-changed";

export function useFollowedArtists() {
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const { artists, status } = useMusicLibrary("following", null, false, revision);

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1);
    window.addEventListener(CHANGE_EVENT, refresh);
    return () => window.removeEventListener(CHANGE_EVENT, refresh);
  }, []);

  function isFollowing(id: string) {
    return artists.some((artist) => artist.id === id);
  }

  async function toggleFollow(id: string) {
    if (saving || status !== "ready") return;
    setSaving(true);
    setError(false);
    try {
      const response = await fetch(`/api/jellyfin/favorites/${encodeURIComponent(id)}`, {
        method: isFollowing(id) ? "DELETE" : "POST",
      });
      if (!response.ok) throw new Error("Could not update artist");
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return { artists, isFollowing, toggleFollow, saving, status, error };
}
