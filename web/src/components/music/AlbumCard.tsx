"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor } from "@/lib/backdrop";
import { getArtistById, type Album } from "@/lib/music";

export default function AlbumCard({ album }: { album: Album }) {
  const artist = getArtistById(album.artistId);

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
        {album.badge && (
          <span
            className="
              absolute
              left-3
              top-3
              rounded-full
              border
              border-[#D4AF37]/40
              bg-[#D4AF37]/10
              px-2
              py-0.5
              text-[10px]
              font-semibold
              uppercase
              tracking-wide
              text-[#D4AF37]
              backdrop-blur-md
            "
          >
            {album.badge}
          </span>
        )}

        <div className="border-t border-white/10 bg-black/30 p-3 backdrop-blur-xl">
          <p className="truncate text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
            {album.title}
          </p>
          <p className="truncate text-xs text-white/50">{artist?.name ?? "Unknown Artist"}</p>
        </div>
      </motion.div>
    </Link>
  );
}
