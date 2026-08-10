"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import Row from "@/components/media/browse/Row";
import TrackList from "@/components/music/TrackList";
import AlbumCard from "@/components/music/AlbumCard";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import { PlayIcon } from "@/components/music/icons";
import type { RealAlbum, RealTrack } from "@/lib/jellyfin/musicMappers";
import {
  getAlbumById,
  getArtistById,
  getGenreById,
  getSimilarAlbums,
  getTracksForAlbum,
} from "@/lib/music";

function RealAlbumDetail({
  album,
  tracks,
  similarAlbums,
}: {
  album: RealAlbum;
  tracks: RealTrack[];
  similarAlbums: RealAlbum[];
}) {
  const { playQueue } = useMusicPlayer();
  const playerTracks: PlayerTrack[] = tracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
    albumId: track.albumId ?? album.id,
    albumTitle: track.albumTitle ?? album.title,
    artistName: track.artistName ?? album.artistName,
  }));
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${album.id}`]);

  return (
    <>
      <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end">
        <div
          className={`
            relative
            h-52
            w-52
            shrink-0
            overflow-hidden
            rounded-xl
            border
            border-white/10
            bg-gradient-to-br
            shadow-[0_10px_40px_rgba(0,0,0,0.5)]
            ${cardGradientFor(album.id)}
          `}
        >
          {!exhausted && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={attachRef}
              src={src}
              alt=""
              onError={onError}
              className="h-full w-full object-cover"
            />
          )}

          {exhausted && (
            <div className="flex h-full items-center justify-center text-3xl font-semibold tracking-tight text-white/10">
              {initialsFor(album.title)}
            </div>
          )}
        </div>

        <div className="flex-1">
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            {album.title}
          </h1>

          <p className="mt-2 text-lg text-white/70">{album.artistName ?? "Unknown Artist"}</p>

          <p className="mt-2 text-sm text-white/50">
            {album.year ?? ""} · {tracks.length} tracks
          </p>

          {album.genres.length > 0 && (
            <p className="mt-1 text-sm text-white/50">{album.genres.join(", ")}</p>
          )}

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
        <TrackList tracks={playerTracks} />
      </section>

      {similarAlbums.length > 0 && (
        <Row title="More Like This" viewAllHref="/home/music/browse/albums" itemWidthClassName="w-[180px]">
          {similarAlbums.map((similarAlbum) => (
            <RealAlbumCard key={similarAlbum.id} album={similarAlbum} />
          ))}
        </Row>
      )}
    </>
  );
}

export default function AlbumDetailPage() {
  const { albumId } = useParams<{ albumId: string }>();
  const album = getAlbumById(albumId);
  const { playQueue } = useMusicPlayer();

  const [realAlbum, setRealAlbum] = useState<RealAlbum | null>(null);
  const [realTracks, setRealTracks] = useState<RealTrack[]>([]);
  const [realSimilarAlbums, setRealSimilarAlbums] = useState<RealAlbum[]>([]);
  const [realFailed, setRealFailed] = useState(false);

  useEffect(() => {
    if (album) return;

    fetch(`/api/jellyfin/music/album/${albumId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: { album: RealAlbum; tracks: RealTrack[]; similarAlbums: RealAlbum[] } | null
        ) => {
          if (!data) {
            setRealFailed(true);
            return;
          }
          setRealAlbum(data.album);
          setRealTracks(data.tracks);
          setRealSimilarAlbums(data.similarAlbums);
        }
      )
      .catch(() => setRealFailed(true));
  }, [album, albumId]);

  if (!album) {
    if (realAlbum) {
      return (
        <RealAlbumDetail album={realAlbum} tracks={realTracks} similarAlbums={realSimilarAlbums} />
      );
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
        {realFailed ? "Album not found." : "Loading…"}
      </div>
    );
  }

  const artist = getArtistById(album.artistId);
  const tracks = getTracksForAlbum(album);
  const playerTracks: PlayerTrack[] = tracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
    albumId: track.albumId,
    albumTitle: album.title,
    artistName: artist?.name,
  }));
  const similarAlbums = getSimilarAlbums(album);
  const genres = album.genreIds
    .map((id) => getGenreById(id))
    .filter((genre): genre is NonNullable<typeof genre> => genre !== undefined);

  const totalSeconds = tracks.reduce((sum, track) => {
    const [minutes, seconds] = track.duration.split(":").map(Number);
    return sum + minutes * 60 + seconds;
  }, 0);
  const totalMinutes = Math.round(totalSeconds / 60);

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
            ${cardGradientFor(album.id)}
          `}
        >
          <div className="flex h-full items-center justify-center text-3xl font-semibold tracking-tight text-white/10">
            {album.type}
          </div>
        </div>

        <div className="flex-1">
          {album.badge && (
            <span
              className="
                mb-3
                inline-block
                w-fit
                rounded-full
                border
                border-[#D4AF37]/40
                bg-[#D4AF37]/10
                px-3
                py-1
                text-xs
                font-medium
                uppercase
                tracking-wide
                text-[#D4AF37]
              "
            >
              {album.badge}
            </span>
          )}

          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            {album.title}
          </h1>

          {artist && (
            <Link
              href={`/home/music/artist/${artist.id}`}
              className="mt-2 inline-block text-lg text-white/70 transition hover:text-[#D4AF37]"
            >
              {artist.name}
            </Link>
          )}

          <p className="mt-2 text-sm text-white/50">
            {album.type} · {album.releaseDate} · {tracks.length} tracks · {totalMinutes} min
          </p>

          {genres.length > 0 && (
            <p className="mt-1 text-sm text-white/50">{genres.map((genre) => genre.name).join(", ")}</p>
          )}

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
        <TrackList tracks={playerTracks} />
      </section>

      {similarAlbums.length > 0 && (
        <Row
          title="Similar Albums"
          viewAllHref="/home/music/browse/albums"
          items={similarAlbums}
          renderItem={(similarAlbum) => <AlbumCard album={similarAlbum} />}
          itemWidthClassName="w-[180px]"
        />
      )}
    </>
  );
}
