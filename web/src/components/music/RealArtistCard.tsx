"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import type { RealArtist } from "@/lib/jellyfin/musicMappers";

export default function RealArtistCard({ artist, compact = false }: { artist: RealArtist; compact?: boolean }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${artist.id}`]);

  return (
    <Link href={`/home/music/artist/${artist.id}`} className="block w-full text-center">
      <motion.div
        whileHover={{ scale: 1.06 }}
        transition={{ duration: 0.2 }}
        className={`
          relative
          mx-auto
          aspect-square
          w-full
          max-w-[160px]
          cursor-pointer
          overflow-hidden
          rounded-full
          border
          border-white/10
          bg-gradient-to-br
          ${cardGradientFor(artist.id)}
          transition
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
          <div className={`flex h-full items-center justify-center text-2xl font-semibold tracking-tight ${compact ? "text-white/55" : "text-white/10"}`}>
            {initialsFor(artist.name)}
          </div>
        )}
      </motion.div>

      <p className={`font-medium text-white ${compact ? "mt-2 line-clamp-2 wrap-break-word text-xs leading-snug" : "mt-3 truncate text-sm"}`}>{artist.name}</p>
    </Link>
  );
}
