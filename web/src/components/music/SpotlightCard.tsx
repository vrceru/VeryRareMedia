"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor } from "@/lib/backdrop";
import { getArtistById, type Album } from "@/lib/music";

export default function SpotlightCard({ album }: { album: Album }) {
  const artist = getArtistById(album.artistId);

  return (
    <Link href={`/home/music/album/${album.id}`} className="block w-full">
      <motion.div
        whileHover={{ y: -4 }}
        transition={{ duration: 0.2 }}
        className="w-full"
      >
        <div
          className={`
            group
            relative
            aspect-square
            w-full
            overflow-hidden
            rounded-2xl
            border
            border-white/10
            bg-gradient-to-br
            transition
            hover:border-[#D4AF37]/50
            ${cardGradientFor(album.id)}
          `}
        >
          {album.badge && (
            <span
              className="
                absolute
                left-4
                top-4
                rounded-full
                border
                border-[#D4AF37]/40
                bg-black/40
                px-2.5
                py-1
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
        </div>

        <div className="mt-3">
          <p className="truncate text-base font-semibold text-white">{album.title}</p>
          <p className="truncate text-sm text-white/50">{artist?.name ?? "Unknown Artist"}</p>
        </div>
      </motion.div>
    </Link>
  );
}
