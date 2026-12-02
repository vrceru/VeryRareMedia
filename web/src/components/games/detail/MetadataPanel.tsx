import type { Game } from "@/lib/games";
import type { IgdbGameData } from "@/lib/games/igdb";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-white/5 py-2.5 text-sm last:border-b-0">
      <dt className="text-white/40">{label}</dt>
      <dd className="text-right text-white/80">{value}</dd>
    </div>
  );
}

function formatReleaseDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

// Steam-style "About This Game" key/value rows. Every row is independently
// omitted when the underlying data isn't available — no "N/A" placeholders.
export default function MetadataPanel({ game, igdb }: { game: Game; igdb: IgdbGameData | null }) {
  const developer = igdb?.developers.join(", ") || game.developer;
  return (
    <section className="h-fit rounded-2xl border border-white/10 bg-black/20 p-5">
      <dl>
        {igdb?.releaseDate && <Row label="Release Date" value={formatReleaseDate(igdb.releaseDate)} />}
        {igdb && igdb.publishers.length > 0 && <Row label="Publisher" value={igdb.publishers.join(", ")} />}
        {developer && <Row label="Developer" value={developer} />}
        <Row label="Platform" value={game.platform} />
        {igdb && igdb.languages.length > 0 && <Row label="Languages" value={igdb.languages.join(", ")} />}
      </dl>
    </section>
  );
}
