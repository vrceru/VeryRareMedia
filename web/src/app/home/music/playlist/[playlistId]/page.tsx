"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { cardGradientFor } from "@/lib/backdrop";
import TrackList from "@/components/music/TrackList";
import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import { PlayIcon } from "@/components/music/icons";
import { getAlbumById, getArtistById, getPlaylistById, getTracksForPlaylist } from "@/lib/music";
import type { RealTrack } from "@/lib/jellyfin/musicMappers";

function RealPlaylistDetail({
  playlist,
  tracks,
}: {
  playlist: { id: string; title: string };
  tracks: RealTrack[];
}) {
  const { playQueue } = useMusicPlayer();
  const playerTracks: PlayerTrack[] = tracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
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
  const playlist = getPlaylistById(playlistId);
  const { playQueue } = useMusicPlayer();

  const [realPlaylist, setRealPlaylist] = useState<{ id: string; title: string } | null>(null);
  const [realTracks, setRealTracks] = useState<RealTrack[]>([]);
  const [realFailed, setRealFailed] = useState(false);

  useEffect(() => {
    if (playlist) return;

    fetch(`/api/jellyfin/music/playlist/${playlistId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { playlist: { id: string; title: string }; tracks: RealTrack[] } | null) => {
        if (!data) {
          setRealFailed(true);
          return;
        }
        setRealPlaylist(data.playlist);
        setRealTracks(data.tracks);
      })
      .catch(() => setRealFailed(true));
  }, [playlist, playlistId]);

  if (!playlist) {
    if (realPlaylist) {
      return <RealPlaylistDetail playlist={realPlaylist} tracks={realTracks} />;
    }

    return (
      <div
        className="
          flex
          min-h-[400px]
          items-center
          justify-center
          rounded-2xl
          border
          border-white/10
          text-white/40
        "
      >
        {realFailed ? "Playlist not found." : "Loading…"}
      </div>
    );
  }

  const tracks = getTracksForPlaylist(playlist);
  const playerTracks: PlayerTrack[] = tracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
    albumId: track.albumId,
    albumTitle: getAlbumById(track.albumId)?.title,
    artistName: getArtistById(track.artistId)?.name,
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

          <p className="mt-2 text-white/60">{playlist.description}</p>

          <p className="mt-2 text-sm text-white/50">
            Curated by {playlist.curatedBy} · {tracks.length} tracks
          </p>

          <button
            onClick={() => playQueue(playerTracks)}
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
