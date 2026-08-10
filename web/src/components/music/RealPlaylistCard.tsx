"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor } from "@/lib/backdrop";

export interface RealPlaylist {
  id: string;
  title: string;
  trackCount?: number;
}

export default function RealPlaylistCard({ playlist }: { playlist: RealPlaylist }) {
  return (
    <Link href={`/home/music/playlist/${playlist.id}`} className="block w-full">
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
          ${cardGradientFor(playlist.id)}
          transition
          hover:z-10
          hover:border-[#D4AF37]/50
        `}
      >
        <div className="border-t border-white/10 bg-black/30 p-3 backdrop-blur-xl">
          <p className="truncate text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
            {playlist.title}
          </p>
          {playlist.trackCount !== undefined && (
            <p className="truncate text-xs text-white/50">{playlist.trackCount} tracks</p>
          )}
        </div>
      </motion.div>
    </Link>
  );
}
