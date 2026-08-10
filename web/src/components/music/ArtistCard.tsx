"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { formatListeners, type Artist } from "@/lib/music";

export default function ArtistCard({ artist }: { artist: Artist }) {
  return (
    <Link href={`/home/music/artist/${artist.id}`} className="block w-full">
      <motion.div
        whileHover={{ scale: 1.06 }}
        transition={{ duration: 0.2 }}
        className="flex w-full flex-col items-center gap-3 text-center"
      >
        <div
          className={`
            flex
            aspect-square
            w-full
            items-center
            justify-center
            overflow-hidden
            rounded-full
            border
            border-white/10
            bg-gradient-to-br
            text-2xl
            font-semibold
            text-white/70
            transition
            hover:border-[#D4AF37]/50
            ${cardGradientFor(artist.id)}
          `}
        >
          {initialsFor(artist.name)}
        </div>

        <div className="w-full">
          <p className="truncate text-sm font-medium text-white">{artist.name}</p>
          <p className="truncate text-xs text-white/50">
            {formatListeners(artist.monthlyListeners)} monthly listeners
          </p>
        </div>
      </motion.div>
    </Link>
  );
}
