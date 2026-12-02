"use client";

import TrackRow from "@/components/music/TrackRow";
import type { PlayerTrack } from "@/components/music/MusicPlayerContext";

interface TrackListProps {
  tracks: PlayerTrack[];
  showArtist?: boolean;
  showAlbum?: boolean;
  mobileAlbumLayout?: boolean;
}

export default function TrackList({ tracks, showArtist, showAlbum, mobileAlbumLayout }: TrackListProps) {
  if (tracks.length === 0) {
    return (
      <div
        className="
          flex
          min-h-[200px]
          items-center
          justify-center
          rounded-2xl
          border
          border-white/10
          text-white/40
        "
      >
        No tracks yet.
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {tracks.map((track, index) => (
        <TrackRow
          key={`${track.id}-${index}`}
          track={track}
          index={index + 1}
          queue={tracks}
          showArtist={showArtist}
          showAlbum={showAlbum}
          mobileAlbumLayout={mobileAlbumLayout}
        />
      ))}
    </div>
  );
}
