"use client";

import { useState } from "react";
import { PlayIcon } from "@/components/games/icons";

type MediaItem = { type: "video"; youtubeId: string; thumbUrl: string } | { type: "image"; url: string };

// Steam-store-style media viewer: one large preview frame with a filmstrip
// of thumbnails underneath (trailer first, if there is one, then
// screenshots) — clicking a thumbnail swaps what's shown in the frame,
// matching how Steam's own game pages present trailer + screenshots
// together rather than as two separate, disconnected sections.
export default function MediaViewer({
  trailerYoutubeId,
  screenshotUrls,
  posterUrl,
}: {
  trailerYoutubeId: string | null;
  screenshotUrls: string[];
  posterUrl: string;
}) {
  const items: MediaItem[] = [
    ...(trailerYoutubeId ? [{ type: "video" as const, youtubeId: trailerYoutubeId, thumbUrl: posterUrl }] : []),
    ...screenshotUrls.map((url) => ({ type: "image" as const, url })),
  ];

  const [activeIndex, setActiveIndex] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(false);

  if (items.length === 0) return null;

  const active = items[activeIndex];
  const count = items.length;

  function select(index: number) {
    setActiveIndex(index);
    setVideoPlaying(false);
  }

  return (
    <section className="mb-10">
      <div className="relative mb-3 overflow-hidden rounded-2xl border border-white/10 bg-black">
        <div className="relative aspect-video w-full">
          {active.type === "video" ? (
            videoPlaying ? (
              <iframe
                src={`https://www.youtube.com/embed/${active.youtubeId}?autoplay=1`}
                title="Trailer"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 h-full w-full"
              />
            ) : (
              <button
                type="button"
                onClick={() => setVideoPlaying(true)}
                aria-label="Play trailer"
                className="group absolute inset-0 h-full w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={active.thumbUrl} alt="" className="h-full w-full object-cover" />
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 transition group-hover:bg-black/25">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-black transition group-hover:scale-110">
                    <PlayIcon className="h-6 w-6 translate-x-0.5" />
                  </span>
                </div>
              </button>
            )
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={active.url} alt="" className="h-full w-full object-contain bg-black" />
          )}
        </div>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => select((activeIndex - 1 + count) % count)}
              aria-label="Previous"
              className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => select((activeIndex + 1) % count)}
              aria-label="Next"
              className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:bg-black/70"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((item, index) => (
            <button
              key={item.type === "video" ? `video-${item.youtubeId}` : item.url}
              type="button"
              onClick={() => select(index)}
              className={`relative h-16 w-28 shrink-0 overflow-hidden rounded-lg border transition ${
                index === activeIndex ? "border-[#D4AF37]" : "border-white/10 hover:border-white/30"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.type === "video" ? item.thumbUrl : item.url} alt="" className="h-full w-full object-cover" />
              {item.type === "video" && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <PlayIcon className="h-5 w-5 text-white" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
