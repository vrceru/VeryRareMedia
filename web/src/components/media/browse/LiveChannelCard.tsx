"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import ChannelLogo from "@/components/media/browse/ChannelLogo";
import type { LiveChannel } from "@/lib/jellyfin/liveTvMappers";
import { cardGradientFor } from "@/lib/backdrop";

export default function LiveChannelCard({ channel }: { channel: LiveChannel }) {
  return (
    <Link href={`/watch/${channel.id}?from=/home`} className="block w-full">
      <motion.div
        whileHover={{ scale: 1.12 }}
        transition={{ duration: 0.2 }}
        className={`
          group
          relative
          flex
          aspect-video
          w-full
          cursor-pointer
          flex-col
          justify-between
          overflow-hidden
          rounded-xl
          border
          border-white/10
          bg-gradient-to-b
          ${cardGradientFor(channel.id)}
          p-4
          transition
          hover:z-10
          hover:border-[#D4AF37]/50
        `}
      >
        <div
          className="
            flex
            w-fit
            items-center
            gap-1.5
            rounded-full
            border
            border-white/10
            bg-black/20
            px-2.5
            py-1
            backdrop-blur-md
          "
        >
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
          <span className="text-[10px] font-semibold uppercase tracking-wide text-red-500">
            Live
          </span>
        </div>

        <div className="flex items-center gap-3">
          <ChannelLogo
            channel={channel}
            className="h-9 w-14 shrink-0 rounded-lg border border-white/10 bg-black/30 backdrop-blur-md"
          />

          <span className="truncate text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
            {channel.name}
          </span>
        </div>
      </motion.div>
    </Link>
  );
}
