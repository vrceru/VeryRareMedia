"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import GameCard from "@/components/games/GameCard";
import { getGameGenreById, type Game } from "@/lib/games";

export default function GameGenrePage() {
  const { genreId } = useParams<{ genreId: string }>();
  const genre = getGameGenreById(genreId);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!genre) return;

    fetch(`/api/games?genreId=${encodeURIComponent(genre.id)}`)
      .then((res) => (res.ok ? res.json() : { games: [] }))
      .then((data: { games: Game[] }) => setGames(data.games))
      .catch(() => setGames([]))
      .finally(() => setLoading(false));
  }, [genre]);

  if (!genre) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
        Genre not found.
      </div>
    );
  }

  return (
    <>
      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-white">{genre.name}</h1>
        <p className="mt-2 text-sm text-white/60">{genre.description}</p>
      </div>

      {loading ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
          Loading…
        </div>
      ) : games.length === 0 ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
          Nothing to show here yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {games.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      )}
    </>
  );
}
