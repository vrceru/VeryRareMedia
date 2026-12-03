"use client";

import { useEffect, useRef, useState } from "react";
import type { RealTrack } from "@/lib/jellyfin/musicMappers";

export function useShuffleLikedTracks(playShuffledQueue: (tracks: RealTrack[]) => void) {
  const [status, setStatus] = useState<"idle" | "loading" | "empty" | "error">("idle");
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function shuffleLiked() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setStatus("loading");
    try {
      const result = await fetch("/api/jellyfin/music/favorites/tracks", {
        cache: "no-store", signal: controller.signal,
      });
      if (!result.ok) throw new Error("Could not load liked songs");
      const { tracks } = (await result.json()) as { tracks: RealTrack[] };
      if (controller.signal.aborted) return;
      if (tracks.length > 0) playShuffledQueue(tracks);
      setStatus(tracks.length > 0 ? "idle" : "empty");
    } catch {
      if (!controller.signal.aborted) setStatus("error");
    } finally {
      request.current = null;
    }
  }

  return { status, shuffleLiked };
}
