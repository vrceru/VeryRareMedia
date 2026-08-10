"use client";

import { motion } from "framer-motion";
import type { MediaItem } from "@/lib/jellyfin/mappers";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import { useMediaModal } from "@/components/media/browse/MediaModalContext";

export default function MediaCard({ item }: { item: MediaItem }) {
  const { openItem } = useMediaModal();
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${item.id}`]);

  return (
    <motion.button
      type="button"
      onClick={() => openItem(item)}
      whileHover={{ scale: 1.12 }}
      transition={{ duration: 0.2 }}
      className={`
        group
        relative
        flex
        aspect-[2/3]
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
        text-left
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

      <div className="relative border-t border-white/10 bg-black/30 p-4 backdrop-blur-xl">
        <span className="text-xs uppercase tracking-wide text-white/40">
          {item.type}
          {item.year ? ` · ${item.year}` : ""}
        </span>

        <span className="mt-1 block text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
          {item.title}
        </span>
      </div>
    </motion.button>
  );
}
