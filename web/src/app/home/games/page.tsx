import Row from "@/components/media/browse/Row";
import GameCard from "@/components/games/GameCard";
import GamesHero from "@/components/games/GamesHero";
import { getAllGames, getPlatforms, getRecentlyAddedGames } from "@/lib/games/scanner";

const HERO_SLIDE_COUNT = 5;

export default async function GamesHomePage() {
  const [allGames, platforms, recentGames] = await Promise.all([
    getAllGames(),
    getPlatforms(),
    getRecentlyAddedGames(20),
  ]);

  return (
    <>
      <GamesHero games={recentGames.slice(0, HERO_SLIDE_COUNT)} />

      {allGames.length === 0 && (
        <div className="mb-10 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/50">
          No games found. Ask whoever manages the server to add some to the games library.
        </div>
      )}

      <Row title="Recently Added" viewAllHref="/home/games/browse" itemWidthClassName="w-[200px]">
        {recentGames.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </Row>

      {platforms.map((platform) => (
        <Row
          key={platform}
          title={platform}
          viewAllHref={`/home/games/browse?platform=${encodeURIComponent(platform)}`}
          itemWidthClassName="w-[200px]"
        >
          {allGames
            .filter((game) => game.platform === platform)
            .map((game) => (
              <GameCard key={game.id} game={game} />
            ))}
        </Row>
      ))}
    </>
  );
}
