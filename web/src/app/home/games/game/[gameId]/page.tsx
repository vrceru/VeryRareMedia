import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getGameById, getSimilarGames } from "@/lib/games/scanner";
import { getIgdbGameData, IgdbUnavailableError } from "@/lib/games/igdb";
import { isWishlisted } from "@/lib/games/wishlist";
import { cacheGenresFromIgdb } from "@/lib/games/genreOverrides";
import { logServerError } from "@/lib/logger";
import Row from "@/components/media/browse/Row";
import GameCard from "@/components/games/GameCard";
import GameHero from "@/components/games/detail/GameHero";
import MediaViewer from "@/components/games/detail/MediaViewer";
import AboutPanel from "@/components/games/detail/AboutPanel";
import MetadataPanel from "@/components/games/detail/MetadataPanel";
import EmulatorCompatibilityPanel from "@/components/games/detail/EmulatorCompatibilityPanel";

export default async function GameDetailPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;

  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!session) redirect("/signin");

  const game = await getGameById(gameId);

  if (!game) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
        Game not found.
      </div>
    );
  }

  const [similarGames, igdb, wishlisted] = await Promise.all([
    getSimilarGames(game),
    getIgdbGameData(game.title, game.platform).catch((error) => {
      if (!(error instanceof IgdbUnavailableError)) logServerError(`igdb: ${gameId}`, error);
      return null;
    }),
    isWishlisted(session.jellyfinUserId, gameId),
  ]);

  if (igdb && igdb.genres.length > 0) {
    await cacheGenresFromIgdb(game.id, game.genreIds, igdb.genres);
  }

  const trailerPosterUrl = igdb?.screenshotUrls[0] ?? `/api/games/image/${game.id}`;

  return (
    <>
      <GameHero game={game} igdb={igdb} wishlisted={wishlisted} />

      <MediaViewer
        trailerYoutubeId={igdb?.trailerYoutubeId ?? null}
        screenshotUrls={igdb?.screenshotUrls ?? []}
        posterUrl={trailerPosterUrl}
      />

      <div className="mb-10 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <AboutPanel game={game} igdb={igdb} />
        <MetadataPanel game={game} igdb={igdb} />
      </div>

      <EmulatorCompatibilityPanel platform={game.platform} />

      {similarGames.length > 0 && (
        <Row title="Similar Games" viewAllHref="/home/games/browse" itemWidthClassName="w-[200px]">
          {similarGames.map((similarGame) => (
            <GameCard key={similarGame.id} game={similarGame} />
          ))}
        </Row>
      )}
    </>
  );
}
