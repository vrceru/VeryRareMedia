import type { Game } from "@/lib/games";
import type { IgdbGameData } from "@/lib/games/igdb";
import GameCoverArt from "@/components/games/detail/GameCoverArt";
import WishlistButton from "@/components/games/detail/WishlistButton";
import RatingsBadges from "@/components/games/detail/RatingsBadges";
import { DownloadIcon } from "@/components/games/icons";

export default function GameHero({
  game,
  igdb,
  wishlisted,
}: {
  game: Game;
  igdb: IgdbGameData | null;
  wishlisted: boolean;
}) {
  return (
    <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end">
      <GameCoverArt gameId={game.id} title={game.title} />

      <div className="flex-1">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-block w-fit rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium uppercase tracking-wide text-white/60">
            {game.platform}
          </span>
          <RatingsBadges igdb={igdb} />
        </div>

        <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">{game.title}</h1>

        <p className="mt-2 text-lg text-white/70">
          {igdb && igdb.developers.length > 0 ? igdb.developers.join(", ") : game.developer}
        </p>

        <p className="mt-2 text-sm text-white/50">
          {[game.platform, game.releaseYear, game.rating, game.players].filter(Boolean).join(" · ")}
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <a
            href={`/api/games/${game.id}/download`}
            download
            className="flex items-center gap-2 rounded-full bg-white px-8 py-3 text-sm font-semibold text-black transition hover:bg-white/90"
          >
            <DownloadIcon className="h-4 w-4" />
            Download
          </a>

          <WishlistButton gameId={game.id} initialWishlisted={wishlisted} />
        </div>
      </div>
    </div>
  );
}
