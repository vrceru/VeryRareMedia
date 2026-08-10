"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import type { ResumeTrack } from "@/lib/jellyfin/musicMappers";
import ProgressBar from "@/components/media/browse/ProgressBar";

export default function ContinueListeningCard({ track }: { track: ResumeTrack }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${track.artworkItemId}`]);

  return (
    <Link href={`/home/music/album/${track.artworkItemId}`} className="block w-full">
      <motion.div whileHover={{ scale: 1.06 }} transition={{ duration: 0.2 }} className="group">
        <div
          className={`
            relative
            aspect-square
            w-full
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-gradient-to-br
            ${cardGradientFor(track.artworkItemId)}
            transition
            group-hover:border-[#D4AF37]/50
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
            <div className="absolute inset-0 flex items-center justify-center text-2xl font-semibold tracking-tight text-white/10">
              {initialsFor(track.title)}
            </div>
          )}

          <div className="absolute inset-x-2 bottom-2">
            <ProgressBar percent={track.progressPercent} />
          </div>
        </div>

        <p className="mt-3 truncate text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
          {track.title}
        </p>

        {track.artistName && (
          <p className="truncate text-xs text-white/50">{track.artistName}</p>
        )}
      </motion.div>
    </Link>
  );
}
