"use client";

import { useMusicResource } from "@/lib/hooks/useMusicResource";
import MusicDetailStatus from "@/components/music/MusicDetailStatus";
import { useParams } from "next/navigation";
import { cardGradientFor } from "@/lib/backdrop";
import TrackList from "@/components/music/TrackList";
import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import { PlayIcon } from "@/components/music/icons";
import type { RealTrack } from "@/lib/jellyfin/musicMappers";

interface PlaylistDetail {
  playlist: { id: string; title: string };
  tracks: RealTrack[];
}

function RealPlaylistDetail({
  playlist,
  tracks,
}: PlaylistDetail) {
  const { playQueue } = useMusicPlayer();
  const playerTracks: PlayerTrack[] = tracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
    isFavorite: track.isFavorite,
    albumId: track.albumId,
    albumTitle: track.albumTitle,
    artistName: track.artistName,
  }));

  return (
    <>
      <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end">
        <div
          className={`
            h-52
            w-52
            shrink-0
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-gradient-to-br
            shadow-[0_10px_40px_rgba(0,0,0,0.5)]
            ${cardGradientFor(playlist.id)}
          `}
        >
          <div className="flex h-full items-center justify-center text-3xl font-semibold tracking-tight text-white/10">
            Playlist
          </div>
        </div>

        <div className="flex-1">
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            {playlist.title}
          </h1>

          <p className="mt-2 text-sm text-white/50">{tracks.length} tracks</p>

          <button
            onClick={() => playQueue(playerTracks)}
            disabled={playerTracks.length === 0}
            className="
              mt-5
              flex
              items-center
              gap-2
              rounded-full
              bg-white
              px-8
              py-3
              text-sm
              font-semibold
              text-black
              transition
              hover:bg-white/90
              disabled:cursor-not-allowed
              disabled:opacity-40
            "
          >
            <PlayIcon className="h-4 w-4" />
            Play
          </button>
        </div>
      </div>

      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Tracks</h2>
        <TrackList tracks={playerTracks} showArtist showAlbum />
      </section>
    </>
  );
}

export default function PlaylistDetailPage() {
  const { playlistId } = useParams<{ playlistId: string }>();
  const result = useMusicResource<PlaylistDetail>(`/api/jellyfin/music/playlist/${encodeURIComponent(playlistId)}`);
  if (result.status !== "ready") return <MusicDetailStatus item="Playlist" status={result.status} />;
  return <RealPlaylistDetail {...result.data} />;
}
