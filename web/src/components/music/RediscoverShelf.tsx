"use client";

import RecentTrackCard from "@/components/music/RecentTrackCard";
import type { RealTrack } from "@/lib/jellyfin/musicMappers";

export default function RediscoverShelf({ tracks }: { tracks: RealTrack[] }) {
  if (tracks.length === 0) return null;

  return (
    <section aria-label="Rediscover">
      <h2 className="mb-1 text-xl font-semibold tracking-tight text-white">Rediscover</h2>
      <p className="mb-3 text-sm text-white/65">Songs from further back in your listening history.</p>
      <ul className="flex snap-x gap-3 overflow-x-auto overscroll-x-contain pb-3 scrollbar-gold">
        {tracks.map((track) => (
          <li key={track.id} className="w-[clamp(7rem,34vw,10rem)] shrink-0 snap-start">
            <RecentTrackCard track={track} queue={tracks} />
          </li>
        ))}
      </ul>
    </section>
  );
}
