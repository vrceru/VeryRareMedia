"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { GAME_GENRES } from "@/lib/games";

interface GamesFilterRailProps {
  platforms: string[];
}

const ITEM_CLASS_BASE = "block truncate rounded-lg px-2 py-2 text-sm transition";
const ITEM_CLASS_ACTIVE = "bg-[#D4AF37]/10 font-medium text-[#D4AF37]";
const ITEM_CLASS_INACTIVE = "text-white/60 hover:bg-white/5 hover:text-white";

export default function GamesFilterRail({ platforms }: GamesFilterRailProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const onBrowsePage = pathname === "/home/games/browse";
  const activePlatform = onBrowsePage ? searchParams.get("platform") : null;

  return (
    <aside
      className="
        flex
        h-full
        w-72
        shrink-0
        flex-col
        rounded-2xl
        border
        border-white/10
        bg-black/20
      "
    >
      <div className="px-4 pt-4">
        <h2 className="text-sm font-semibold text-white">Browse</h2>
      </div>

      <div className="mt-4 px-2">
        <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-white/40">
          Platforms
        </p>

        <Link
          href="/home/games/browse"
          className={`${ITEM_CLASS_BASE} ${onBrowsePage && !activePlatform ? ITEM_CLASS_ACTIVE : ITEM_CLASS_INACTIVE}`}
        >
          All Platforms
        </Link>

        {platforms.map((platform) => (
          <Link
            key={platform}
            href={`/home/games/browse?platform=${encodeURIComponent(platform)}`}
            className={`${ITEM_CLASS_BASE} ${activePlatform === platform ? ITEM_CLASS_ACTIVE : ITEM_CLASS_INACTIVE}`}
          >
            {platform}
          </Link>
        ))}
      </div>

      <div className="my-3 h-px bg-white/10" />

      <div className="scrollbar-gold min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-white/40">
          Genres
        </p>

        {GAME_GENRES.map((genre) => {
          const active = pathname === `/home/games/genre/${genre.id}`;
          return (
            <Link
              key={genre.id}
              href={`/home/games/genre/${genre.id}`}
              className={`${ITEM_CLASS_BASE} ${active ? ITEM_CLASS_ACTIVE : ITEM_CLASS_INACTIVE}`}
            >
              {genre.name}
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
