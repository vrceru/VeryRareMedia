"use client";

import { useEffect, useState } from "react";
import type { LyricsResponse, SyncedLine } from "@/lib/lyrics/estimateSync";

type LyricsState =
  | { status: "loading" | "not-found" | "instrumental" | "error" }
  | { status: "ready"; lines: SyncedLine[]; synced: boolean };

export function useTrackLyrics(trackId: string, title: string, artist: string, trackDuration?: string, album?: string): LyricsState {
  const params = new URLSearchParams({ title, artist, trackId });
  if (album) params.set("album", album);
  if (trackDuration && /^\d+:\d{2}$/.test(trackDuration)) {
    const [minutes, seconds] = trackDuration.split(":").map(Number);
    params.set("duration", String(minutes * 60 + seconds));
  }
  const requestKey = params.toString();
  const [result, setResult] = useState<{ trackId: string; requestKey: string; state: LyricsState }>();

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    function update(state: LyricsState) {
      if (!signal.aborted) setResult({ trackId, requestKey, state });
    }

    async function load() {
      const response = await fetch(`/api/lyrics?${requestKey}`, { signal });
      if (response.status === 404) return update({ status: "not-found" });
      if (!response.ok) return update({ status: "error" });

      const data = (await response.json()) as LyricsResponse;
      if ("instrumental" in data) return update({ status: "instrumental" });
      if (data.synced.length === 0) return update({ status: "not-found" });
      update({ status: "ready", lines: data.synced, synced: data.precision === "synced" });
    }

    void load().catch(() => update({ status: "error" }));
    return () => controller.abort();
  }, [trackId, requestKey]);

  return result?.trackId === trackId && result.requestKey === requestKey
    ? result.state
    : { status: "loading" };
}
