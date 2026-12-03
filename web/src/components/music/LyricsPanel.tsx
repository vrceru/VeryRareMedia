"use client";

import { useEffect, useRef } from "react";
import type { PlayerTrack } from "@/components/music/MusicPlayerContext";
import { useTrackLyrics } from "@/lib/hooks/useTrackLyrics";

interface LyricsPanelProps {
  track: PlayerTrack;
  currentTime: number;
  onSeek: (seconds: number) => void;
}

function EmptyState({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div
      className="
        flex
        min-h-full
        flex-col
        items-center
        justify-center
        gap-2
        text-center
      "
    >
      <span className="text-sm font-medium text-white/50">{title}</span>
      {subtitle && <span className="text-xs text-white/30">{subtitle}</span>}
    </div>
  );
}

export default function LyricsPanel({ track, currentTime, onSeek }: LyricsPanelProps) {
  const state = useTrackLyrics(track.id, track.title, track.artistName ?? "", track.duration, track.albumTitle);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const activeIndex =
    state.status === "ready" && state.synced
      ? state.lines.reduce((active, line, index) => (line.text.trim() && line.time <= currentTime ? index : active), -1)
      : -1;

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport) return;

    const activeLine = activeLineRef.current;
    if (!activeLine) {
      viewport.scrollTop = 0;
      return;
    }

    const viewportBounds = viewport.getBoundingClientRect();
    const lineBounds = activeLine.getBoundingClientRect();
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    viewport.scrollTo({
      top: viewport.scrollTop + lineBounds.top - viewportBounds.top + (lineBounds.height - viewport.clientHeight) / 2,
      behavior: reduceMotion ? "instant" : "smooth",
    });
  }, [activeIndex, track.id]);

  return (
    <div ref={scrollRef} className="scrollbar-gold h-full overflow-y-auto p-5 max-sm:overscroll-contain max-sm:p-3 max-sm:[container-type:size]">
      {renderLyrics()}
    </div>
  );

  function renderLyrics() {
    if (state.status === "loading") {
      return <EmptyState title="Loading lyrics…" />;
    }

    if (state.status === "not-found") {
      return <EmptyState title="No lyrics found for this track" />;
    }

    if (state.status === "instrumental") {
      return <EmptyState title="Instrumental track" />;
    }

    if (state.status !== "ready") {
      return <EmptyState title="Couldn't load lyrics" subtitle="Try again in a moment" />;
    }

    if (!state.synced) {
      return (
        <div className="space-y-2 px-3 py-6 text-center text-lg font-semibold leading-snug wrap-break-word text-white/80">
          {state.lines.map((line, index) => <p key={index}>{line.text}</p>)}
        </div>
      );
    }

    return (
      <div className="space-y-1 py-24 max-sm:py-[max(0px,calc(50cqh_-_1.5rem))]">
        {state.lines.map((line, index) => {
          if (!line.text) return null;
          const isActive = index === activeIndex;

          return (
            <button
              key={`${line.time}-${index}`}
              ref={isActive ? activeLineRef : undefined}
              type="button"
              aria-current={isActive ? "true" : undefined}
              onClick={() => onSeek(line.time)}
              className={`
                block
                w-full
                origin-center
                rounded-lg
                px-3
                py-1.5
                text-center
                wrap-break-word
                text-xl
                font-semibold
                leading-snug
                max-sm:text-[clamp(1.25rem,5.5vw,1.5rem)]
                max-sm:[text-shadow:0_1px_10px_rgba(0,0,0,.9)]
                transition-[color,scale]
                duration-300
                motion-reduce:transition-none
                ${isActive ? "scale-105 text-white" : "text-white/30 hover:text-white/60 max-sm:text-white/45"}
              `}
            >
              {isActive && line.words
                ? line.words.map((word, wordIndex) => {
                    const end = word.end ?? line.words?.[wordIndex + 1]?.time;
                    const active = word.time <= currentTime && (end === undefined || currentTime < end);
                    const color = active ? "text-[#F3C969]" : currentTime < word.time ? "text-white/50" : "text-white";
                    return <span key={wordIndex} className={`transition-colors motion-reduce:transition-none ${color}`}>{word.text}</span>;
                  })
                : line.text}
            </button>
          );
        })}
      </div>

    );
  }
}
