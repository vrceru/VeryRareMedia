"use client";

import { useRef, useState } from "react";
import type { RealPlaylist } from "@/lib/jellyfin/musicMappers";
import { useMusicResource } from "@/lib/hooks/useMusicResource";

export const HOTTEST_PLAYLIST_NAME = "Very Rare’s Hottest Playlist";
const PLAYLISTS_URL = "/api/jellyfin/music/playlists";

function normalizeTitle(title: string) {
  return title.trim().toLowerCase().replace(/[’']/g, "");
}

export function useHottestPlaylist() {
  const found = useMusicResource<{ playlists: RealPlaylist[] }>(`${PLAYLISTS_URL}?search=Hottest%20Playlist`);
  const [created, setCreated] = useState<RealPlaylist | null>(null);
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const pending = useRef(false);
  const playlist = created ?? (found.status === "ready"
    ? found.data.playlists.find(({ title }) => normalizeTitle(title) === normalizeTitle(HOTTEST_PLAYLIST_NAME))
    : undefined);

  async function create() {
    if (pending.current || playlist || found.status !== "ready") return;
    pending.current = true;
    setCreating(true);
    setFailed(false);
    try {
      const response = await fetch(PLAYLISTS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: HOTTEST_PLAYLIST_NAME }),
      });
      if (!response.ok) throw new Error("Could not create playlist");
      const { id } = (await response.json()) as { id: string };
      setCreated({ id, title: HOTTEST_PLAYLIST_NAME, trackCount: 0 });
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setCreating(false);
    }
  }

  return { playlist, creating, failed, status: found.status, create };
}
