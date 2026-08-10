"use client";

import { useEffect, useRef, useState } from "react";
import type { PlayerTrack } from "@/components/music/MusicPlayerContext";

interface SyncedLine {
  time: number;
  text: string;
}

type Precision = "synced" | "estimated";

type LyricsState =
  | { status: "loading" }
  | { status: "ready"; lines: SyncedLine[]; precision: Precision; geniusUrl?: string }
  | { status: "not-found" }
  | { status: "unavailable" }
  | { status: "error" };

interface LyricsPanelProps {
  track: PlayerTrack;
  currentTime: number;
  duration: number;
  onSeek: (seconds: number) => void;
}

function EmptyState({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div
      className="
        flex
        min-h-[240px]
        flex-col
        items-center
        justify-center
        gap-2
        rounded-2xl
        border
        border-dashed
        border-white/15
        text-center
      "
    >
      <span className="text-sm font-medium text-white/50">{title}</span>
      {subtitle && <span className="text-xs text-white/30">{subtitle}</span>}
    </div>
  );
}

export default function LyricsPanel({ track, currentTime, duration, onSeek }: LyricsPanelProps) {
  const [state, setState] = useState<LyricsState>({ status: "loading" });
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  // Resets to "loading" the instant the track identity changes, rather than
  // waiting a render for the effect below to notice.
  const [syncedTrackId, setSyncedTrackId] = useState(track.id);
  if (track.id !== syncedTrackId) {
    setSyncedTrackId(track.id);
    setState({ status: "loading" });
  }

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ title: track.title, artist: track.artistName ?? "" });
    if (duration > 0) params.set("duration", String(Math.round(duration)));

    fetch(`/api/lyrics?${params.toString()}`)
      .then(async (response) => {
        if (cancelled) return;

        if (response.status === 404) {
          setState({ status: "not-found" });
          return;
        }
        if (response.status === 501) {
          setState({ status: "unavailable" });
          return;
        }
        if (!response.ok) {
          setState({ status: "error" });
          return;
        }

        const data = (await response.json()) as {
          synced: SyncedLine[];
          precision: Precision;
          geniusUrl?: string;
        };
        setState({ status: "ready", lines: data.synced, precision: data.precision, geniusUrl: data.geniusUrl });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });

    return () => {
      cancelled = true;
    };
    // `duration` deliberately omitted — it settles a moment after the track
    // changes, and re-fetching once it does would just repeat the request
    // LRCLIB's fuzzy /search already answered.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.id, track.title, track.artistName]);

  const activeIndex =
    state.status === "ready"
      ? state.lines.reduce((active, line, index) => (line.time <= currentTime ? index : active), -1)
      : -1;

  useEffect(() => {
    activeLineRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeIndex]);

  if (state.status === "loading") {
    return <EmptyState title="Loading lyrics…" />;
  }

  if (state.status === "unavailable") {
    return <EmptyState title="Lyrics aren't set up yet" subtitle="Ask an admin to configure Genius" />;
  }

  if (state.status === "not-found") {
    return <EmptyState title="No lyrics found for this track" />;
  }

  if (state.status === "error") {
    return <EmptyState title="Couldn't load lyrics" subtitle="Try again in a moment" />;
  }

  return (
    <div>
      <div className="sticky top-0 z-10 flex justify-end bg-black/80 px-3 pb-2 backdrop-blur-sm">
        <span
          className={`
            rounded-full
            border
            px-2
            py-0.5
            text-[10px]
            font-semibold
            uppercase
            tracking-wide
            ${
              state.precision === "synced"
                ? "border-[#D4AF37]/40 text-[#D4AF37]"
                : "border-white/15 text-white/40"
            }
          `}
          title={
            state.precision === "synced"
              ? "Real per-line timing from LRCLIB"
              : "No real timing data found — lines are spaced evenly across the track"
          }
        >
          {state.precision === "synced" ? "Synced" : "Estimated timing"}
        </span>
      </div>

      <div className="space-y-1 py-24">
        {state.lines.map((line, index) => {
          if (!line.text) return null;
          const isActive = index === activeIndex;

          return (
            <button
              key={`${line.time}-${index}`}
              ref={isActive ? activeLineRef : undefined}
              onClick={() => onSeek(line.time)}
              className={`
                block
                w-full
                origin-left
                rounded-lg
                px-3
                py-1.5
                text-left
                text-base
                font-semibold
                leading-snug
                transition-all
                duration-300
                ${isActive ? "scale-105 text-white" : "text-white/30 hover:text-white/60"}
              `}
            >
              {line.text}
            </button>
          );
        })}
      </div>

      {state.geniusUrl && (
        <a
          href={state.geniusUrl}
          target="_blank"
          rel="noreferrer"
          className="block px-3 pb-2 text-xs text-white/30 transition hover:text-white/50"
        >
          Lyrics via Genius
        </a>
      )}
    </div>
  );
}
