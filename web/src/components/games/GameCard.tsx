"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import { getGameGenreById, type Game } from "@/lib/games";

const MAX_HOVER_GENRES = 2;

export default function GameCard({ game }: { game: Game }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/games/image/${game.id}`]);

  const genres = game.genreIds
    .map((id) => getGameGenreById(id))
    .filter((genre): genre is NonNullable<typeof genre> => genre !== undefined)
    .slice(0, MAX_HOVER_GENRES);

  return (
    <Link href={`/home/games/game/${game.id}`} className="block w-full">
      <motion.div
        whileHover={{ scale: 1.06 }}
        transition={{ duration: 0.2 }}
        className={`
          group
          relative
          flex
          aspect-[3/4]
          w-full
          cursor-pointer
          flex-col
          justify-end
          overflow-hidden
          rounded-xl
          border
          border-white/10
          bg-gradient-to-br
          ${cardGradientFor(game.id)}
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
          <div className="flex flex-1 items-center justify-center text-3xl font-semibold tracking-tight text-white/10">
            {initialsFor(game.title)}
          </div>
        )}

        <div
          className="
            absolute
            inset-x-0
            top-0
            bottom-16
            flex
            flex-col
            justify-end
            gap-2
            bg-gradient-to-t
            from-black/90
            via-black/40
            to-transparent
            p-3
            opacity-0
            transition
            group-hover:opacity-100
          "
        >
          {genres.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {genres.map((genre) => (
                <span
                  key={genre.id}
                  className="rounded-full border border-white/20 bg-black/40 px-2 py-0.5 text-[10px] font-medium text-white/80 backdrop-blur-md"
                >
                  {genre.name}
                </span>
              ))}
            </div>
          )}

          <p className="line-clamp-3 text-xs leading-snug text-white/70">{game.description}</p>
        </div>

        <div className="relative border-t border-white/10 bg-black/30 p-3 backdrop-blur-xl">
          <p className="truncate text-sm font-medium text-white transition group-hover:text-[#D4AF37]">
            {game.title}
          </p>
          <p className="truncate text-xs text-white/50">{game.platform}</p>
        </div>
      </motion.div>
    </Link>
  );
}
