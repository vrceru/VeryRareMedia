"use client";

import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import TrackArt from "@/components/music/TrackArt";

export default function RecentTrackCard({ track, queue }: { track: PlayerTrack; queue: PlayerTrack[] }) {
  const { currentTrack, playTrack } = useMusicPlayer();
  const isActive = currentTrack?.id === track.id;

  return (
    <button onClick={() => playTrack(track, queue)} className="block w-full text-left">
      <TrackArt
        albumId={track.albumId}
        title={track.title}
        className={`
          aspect-square
          w-full
          text-2xl
          transition
          ${isActive ? "border-[#D4AF37]/60" : "hover:border-[#D4AF37]/50"}
        `}
      />

      <div className="mt-2">
        <p className={`truncate text-sm font-medium ${isActive ? "text-[#D4AF37]" : "text-white"}`}>
          {track.title}
        </p>
        <p className="truncate text-xs text-white/50">{track.artistName ?? "Unknown Artist"}</p>
      </div>
    </button>
  );
}
