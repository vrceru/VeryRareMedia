import type { IgdbGameData } from "@/lib/games/igdb";

// Mirrors FeaturedMediaHero.tsx's CriticScore pill (same green/red split at
// 60%), labeled "IGDB" rather than "RT" since this is IGDB's aggregated
// critic score, not Rotten Tomatoes.
const FRESH_THRESHOLD = 60;

function CriticScorePill({ score }: { score: number }) {
  const fresh = score >= FRESH_THRESHOLD;
  return (
    <span
      className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
        fresh ? "border-green-400/40 bg-green-400/10 text-green-300" : "border-red-500/40 bg-red-500/10 text-red-300"
      }`}
      title={`IGDB aggregated critic score: ${score}%`}
    >
      <span className="text-[10px] uppercase tracking-wider opacity-70">IGDB</span>
      {score}%
    </span>
  );
}

function AgeRatingPill({ organization, label }: { organization: string; label: string }) {
  return (
    <span
      className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/70"
      title={`${organization} rating`}
    >
      {organization === "Other" ? label : `${organization} ${label}`}
    </span>
  );
}

// Both pieces are independently optional — a game can have neither, either,
// or both, entirely depending on what IGDB actually returned.
export default function RatingsBadges({ igdb }: { igdb: IgdbGameData | null }) {
  if (!igdb) return null;
  if (igdb.aggregatedRating === null && igdb.ageRatings.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {igdb.aggregatedRating !== null && <CriticScorePill score={igdb.aggregatedRating} />}
      {igdb.ageRatings.map((rating) => (
        <AgeRatingPill key={`${rating.organization}-${rating.label}`} organization={rating.organization} label={rating.label} />
      ))}
    </div>
  );
}
