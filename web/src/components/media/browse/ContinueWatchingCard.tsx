"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import type { MediaItem } from "@/lib/jellyfin/mappers";
import ProgressBar from "@/components/media/browse/ProgressBar";

// An episode's own artwork is a still from that episode; a movie's is a poster,
// which crops badly at 16:9. Backdrop first covers both, with Thumb as the
// middle ground Jellyfin often has for episodes.
function stillSources(item: MediaItem): string[] {
  return item.type === "Episode"
    ? [
        `/api/jellyfin/image/${item.id}?type=Primary`,
        `/api/jellyfin/image/${item.id}?type=Thumb`,
      ]
    : [
        `/api/jellyfin/image/${item.id}?type=Backdrop`,
        `/api/jellyfin/image/${item.id}?type=Primary`,
      ];
}

function episodeLabel(item: MediaItem): string | undefined {
  if (item.type !== "Episode") return undefined;

  const code = `S${item.seasonNumber ?? 1}:E${item.episodeNumber ?? 1}`;
  return item.seriesName ? `${item.seriesName} · ${code}` : code;
}

export default function ContinueWatchingCard({ item }: { item: MediaItem }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks(stillSources(item));
  const label = episodeLabel(item);

  return (
    <Link href={`/watch/${item.id}?from=/home`} className="block w-full">
      <motion.div
        whileHover={{ scale: 1.06 }}
        transition={{ duration: 0.2 }}
        className={`
          group
          relative
          flex
          aspect-video
          w-full
          cursor-pointer
          flex-col
          justify-end
          overflow-hidden
          rounded-xl
          border
          border-white/10
          bg-gradient-to-b
          ${cardGradientFor(item.id)}
          transition
          hover:z-10
          hover:border-[#D4AF37]/50
        `}
      >
        {!exhausted && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            ref={attachRef}
            src={src}
            alt=""
            onError={onError}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        {exhausted && (
          <div className="absolute inset-0 flex items-center justify-center text-3xl font-semibold tracking-tight text-white/10">
            {initialsFor(item.title)}
          </div>
        )}

        <div
          className="
            absolute
            inset-0
            flex
            items-center
            justify-center
            bg-black/40
            opacity-0
            transition
            group-hover:opacity-100
          "
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-black/50 backdrop-blur-md">
            <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5 text-white" fill="currentColor" aria-hidden>
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </div>

        <div className="relative border-t border-white/10 bg-black/50 p-3 backdrop-blur-xl">
          {label && (
            <span className="block truncate text-[11px] uppercase tracking-wide text-white/40">
              {label}
            </span>
          )}

          <span className="mt-0.5 block truncate text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
            {item.title}
          </span>

          <div className="mt-2">
            <ProgressBar percent={item.progressPercent ?? 0} />
          </div>
        </div>
      </motion.div>
    </Link>
  );
}
