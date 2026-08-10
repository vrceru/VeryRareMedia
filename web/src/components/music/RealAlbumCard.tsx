"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import type { RealAlbum } from "@/lib/jellyfin/musicMappers";

export default function RealAlbumCard({ album }: { album: RealAlbum }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${album.id}`]);

  return (
    <Link href={`/home/music/album/${album.id}`} className="block w-full">
      <motion.div
        whileHover={{ scale: 1.06 }}
        transition={{ duration: 0.2 }}
        className={`
          group
          relative
          flex
          aspect-square
          w-full
          cursor-pointer
          flex-col
          justify-end
          overflow-hidden
          rounded-xl
          border
          border-white/10
          bg-gradient-to-br
          ${cardGradientFor(album.id)}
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
            {initialsFor(album.title)}
          </div>
        )}

        <div className="relative border-t border-white/10 bg-black/30 p-3 backdrop-blur-xl">
          <p className="truncate text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
            {album.title}
          </p>
          <p className="truncate text-xs text-white/50">{album.artistName ?? "Unknown Artist"}</p>
        </div>
      </motion.div>
    </Link>
  );
}
