"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import GameCard from "@/components/games/GameCard";
import GameToolbar from "@/components/games/GameToolbar";
import Pagination from "@/components/music/Pagination";
import { filterGames, type Game, type GameSortOption } from "@/lib/games";

const PAGE_SIZE = 20;

export default function GamesBrowsePage() {
  return (
    <Suspense fallback={null}>
      <GamesBrowseContent />
    </Suspense>
  );
}

function GamesBrowseContent() {
  const searchParams = useSearchParams();
  const platform = searchParams.get("platform");

  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<GameSortOption>("title-asc");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Resets the loading state the instant the platform filter changes, rather
  // than waiting a render for the effect below to notice.
  const [syncedPlatform, setSyncedPlatform] = useState(platform);
  if (platform !== syncedPlatform) {
    setSyncedPlatform(platform);
    setLoading(true);
  }

  useEffect(() => {
    const url = platform ? `/api/games?platform=${encodeURIComponent(platform)}` : "/api/games";

    fetch(url)
      .then((res) => (res.ok ? res.json() : { games: [] }))
      .then((data: { games: Game[] }) => setGames(data.games))
      .catch(() => setGames([]))
      .finally(() => setLoading(false));
  }, [platform]);

  const filteredGames = useMemo(
    () => filterGames(games, { query, sort }),
    [games, query, sort]
  );

  const visibleGames = filteredGames.slice(0, visibleCount);

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">{platform ?? "All Games"}</h1>

      <GameToolbar
        query={query}
        onQueryChange={(value) => {
          setQuery(value);
          setVisibleCount(PAGE_SIZE);
        }}
        sort={sort}
        onSortChange={setSort}
      />

      {loading ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
          Loading…
        </div>
      ) : visibleGames.length === 0 ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
          Nothing to show here yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {visibleGames.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      )}

      <Pagination
        visibleCount={visibleGames.length}
        total={filteredGames.length}
        onLoadMore={() => setVisibleCount((count) => count + PAGE_SIZE)}
      />
    </>
  );
}
