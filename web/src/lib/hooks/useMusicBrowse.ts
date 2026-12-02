"use client";

import { useEffect, useState } from "react";
import type { RealAlbum, RealArtist } from "@/lib/jellyfin/musicMappers";
import type { RealPlaylist } from "@/lib/jellyfin/musicMappers";
import type { MusicBrowseType } from "@/lib/musicBrowse";

interface BrowsePage {
  totalCount: number;
  albums?: RealAlbum[];
  artists?: RealArtist[];
  genres?: { id: string; name: string }[];
  playlists?: RealPlaylist[];
}

export function useMusicBrowse(type: MusicBrowseType, query: string) {
  const [pages, setPages] = useState<BrowsePage[]>([]);
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await fetch(`/api/jellyfin/music/${type}?${query}&startIndex=${offset}`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Could not load music");
      const page: BrowsePage = await response.json();
      if (controller.signal.aborted) return;
      setPages((previous) => [...previous, page]);
      setStatus("ready");
    }
    load().catch(() => {
      if (!controller.signal.aborted) setStatus("error");
    });
    return () => controller.abort();
  }, [type, query, offset, attempt]);

  const count = pages.reduce((sum, page) => sum + (page[type]?.length ?? 0), 0);
  const last = pages.at(-1);
  const total = last?.[type]?.length ? last.totalCount : count;
  function loadMore() {
    if (status !== "ready" || count >= total) return;
    setStatus("loading");
    setOffset(count);
  }
  function retry() {
    setStatus("loading");
    setAttempt((previous) => previous + 1);
  }
  return { pages, count, total, status, loadMore, retry };
}
