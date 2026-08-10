"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import type { MediaItem } from "@/lib/jellyfin/mappers";

export default function EpisodeCard({ item }: { item: MediaItem }) {
  // An episode's Primary image is its own still. Falling back to the series
  // poster keeps the row filled when a scrape only produced show-level art.
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks(
    [
      `/api/jellyfin/image/${item.id}?type=Primary`,
      `/api/jellyfin/image/${item.id}?type=Thumb`,
      item.seriesId ? `/api/jellyfin/image/${item.seriesId}?type=Backdrop` : undefined,
    ].filter((source): source is string => Boolean(source))
  );

  const code = `S${item.seasonNumber ?? 1}:E${item.episodeNumber ?? 1}`;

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
            {initialsFor(item.seriesName ?? item.title)}
          </div>
        )}

        <div className="relative border-t border-white/10 bg-black/50 p-3 backdrop-blur-xl">
          <span className="block truncate text-[11px] uppercase tracking-wide text-white/40">
            {item.seriesName ? `${item.seriesName} · ${code}` : code}
          </span>

          <span className="mt-0.5 block truncate text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
            {item.title}
          </span>
        </div>
      </motion.div>
    </Link>
  );
}
