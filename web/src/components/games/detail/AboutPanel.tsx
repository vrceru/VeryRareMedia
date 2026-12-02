import { getGameGenreById, type Game } from "@/lib/games";
import type { IgdbGameData } from "@/lib/games/igdb";

// IGDB's summary is preferred (usually a proper store-page-style
// description); this app's own local description is the fallback so the
// panel can also display tags when the summary is unavailable.
export default function AboutPanel({ game, igdb }: { game: Game; igdb: IgdbGameData | null }) {
  const summary = igdb?.summary ?? game.description;

  const localGenreNames = game.genreIds
    .map((id) => getGameGenreById(id)?.name)
    .filter((name): name is string => Boolean(name));

  const tags = Array.from(new Set([...localGenreNames, ...(igdb?.genres ?? [])]));

  if (!summary && tags.length === 0) return null;

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold tracking-tight text-white">About This Game</h2>
      <p className="whitespace-pre-line text-sm leading-relaxed text-white/70">{summary}</p>

      {tags.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/70"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
