"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { heroBackdropFor } from "@/lib/backdrop";
import Row from "@/components/media/browse/Row";
import TrackList from "@/components/music/TrackList";
import AlbumCard from "@/components/music/AlbumCard";
import ArtistCard from "@/components/music/ArtistCard";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import { useFollowedArtists } from "@/components/music/useFollowedArtists";
import { PlayIcon, ShuffleIcon } from "@/components/music/icons";
import type { RealAlbum, RealArtist, RealTrack } from "@/lib/jellyfin/musicMappers";
import {
  MOCK_TRACKS_ALL,
  formatListeners,
  getAlbumsForArtist,
  getArtistById,
  getSimilarArtists,
  getTracksForAlbum,
} from "@/lib/music";

function RealArtistDetail({ artist, albums }: { artist: RealArtist; albums: RealAlbum[] }) {
  const { playQueue } = useMusicPlayer();

  // There's no "popular tracks" endpoint for a real artist yet — their most
  // recent album (already sorted newest-first by the artist API route) is
  // the closest honest substitute for a Play button.
  function handlePlay() {
    const topAlbum = albums[0];
    if (!topAlbum) return;

    fetch(`/api/jellyfin/music/album/${topAlbum.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { tracks: RealTrack[] } | null) => {
        if (!data || data.tracks.length === 0) return;

        const playerTracks: PlayerTrack[] = data.tracks.map((track) => ({
          id: track.id,
          title: track.title,
          duration: track.duration,
          albumId: track.albumId ?? topAlbum.id,
          albumTitle: track.albumTitle ?? topAlbum.title,
          artistName: track.artistName ?? topAlbum.artistName ?? artist.name,
        }));
        playQueue(playerTracks);
      })
      .catch(() => {});
  }

  return (
    <>
      <div
        style={{ backgroundImage: heroBackdropFor(artist.id) }}
        className="relative mb-10 h-[280px] w-full overflow-hidden rounded-2xl border border-white/10"
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

        <div className="relative flex h-full flex-col justify-end p-10">
          <h1 className="text-4xl font-semibold tracking-tight text-white md:text-5xl">
            {artist.name}
          </h1>

          {artist.genres.length > 0 && (
            <p className="mt-2 text-white/60">{artist.genres.join(", ")}</p>
          )}

          <div className="mt-6 flex gap-4">
            <button
              onClick={handlePlay}
              disabled={albums.length === 0}
              className="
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
      </div>

      {artist.overview && (
        <section className="mb-12 max-w-2xl">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-white/40">About</h2>
          <p className="text-sm leading-relaxed text-white/70">{artist.overview}</p>
        </section>
      )}

      {albums.length > 0 && (
        <Row title="Discography" viewAllHref="/home/music" itemWidthClassName="w-[180px]">
          {albums.map((album) => (
            <RealAlbumCard key={album.id} album={album} />
          ))}
        </Row>
      )}
    </>
  );
}

export default function ArtistDetailPage() {
  const { artistId } = useParams<{ artistId: string }>();
  const artist = getArtistById(artistId);
  const { playTrack, toggleShuffle, playQueue } = useMusicPlayer();
  const { isFollowing, toggleFollow } = useFollowedArtists();

  const [realArtist, setRealArtist] = useState<RealArtist | null>(null);
  const [realAlbums, setRealAlbums] = useState<RealAlbum[]>([]);
  const [realFailed, setRealFailed] = useState(false);

  useEffect(() => {
    if (artist) return;

    fetch(`/api/jellyfin/music/artist/${artistId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { artist: RealArtist; albums: RealAlbum[] } | null) => {
        if (!data) {
          setRealFailed(true);
          return;
        }
        setRealArtist(data.artist);
        setRealAlbums(data.albums);
      })
      .catch(() => setRealFailed(true));
  }, [artist, artistId]);

  if (!artist) {
    if (realArtist) {
      return <RealArtistDetail artist={realArtist} albums={realAlbums} />;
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
        {realFailed ? "Artist not found." : "Loading…"}
      </div>
    );
  }

  const albums = getAlbumsForArtist(artist);
  const similarArtists = getSimilarArtists(artist);
  const popularTracks = MOCK_TRACKS_ALL.filter((track) => track.artistId === artist.id).slice(0, 5);
  const popularPlayerTracks: PlayerTrack[] = popularTracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
    albumId: track.albumId,
    artistName: artist.name,
  }));

  function handlePlayPopular() {
    if (popularPlayerTracks.length > 0) {
      playTrack(popularPlayerTracks[0], popularPlayerTracks);
    }
  }

  function handleShufflePlay() {
    if (!artist) return;
    const album = albums[0];
    if (!album) return;

    toggleShuffle();
    const tracks = getTracksForAlbum(album);
    const artistName = artist.name;
    playQueue(
      tracks.map((track) => ({
        id: track.id,
        title: track.title,
        duration: track.duration,
        albumId: track.albumId,
        albumTitle: album.title,
        artistName,
      }))
    );
  }

  return (
    <>
      <div
        style={{ backgroundImage: heroBackdropFor(artist.id) }}
        className="relative mb-10 h-[280px] w-full overflow-hidden rounded-2xl border border-white/10"
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

        <div className="relative flex h-full flex-col justify-end p-10">
          <div className="mb-3 flex items-center gap-2">
            <h1 className="text-4xl font-semibold tracking-tight text-white md:text-5xl">
              {artist.name}
            </h1>

            {artist.verified && (
              <span
                className="
                  rounded-full
                  border
                  border-[#D4AF37]/40
                  bg-[#D4AF37]/10
                  px-2
                  py-0.5
                  text-xs
                  font-semibold
                  text-[#D4AF37]
                "
              >
                Verified
              </span>
            )}
          </div>

          <p className="text-white/60">{formatListeners(artist.monthlyListeners)} monthly listeners</p>

          <div className="mt-6 flex gap-4">
            <button
              onClick={handlePlayPopular}
              className="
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

            <button
              onClick={handleShufflePlay}
              className="
                flex
                items-center
                gap-2
                rounded-full
                border
                border-white/30
                bg-black/20
                px-8
                py-3
                text-sm
                font-semibold
                text-white
                backdrop-blur-md
                transition
                hover:bg-black/30
              "
            >
              <ShuffleIcon className="h-4 w-4" />
              Shuffle
            </button>

            <button
              onClick={() => toggleFollow(artist.id)}
              className={`
                rounded-full
                border
                px-8
                py-3
                text-sm
                font-semibold
                backdrop-blur-md
                transition
                ${
                  isFollowing(artist.id)
                    ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]"
                    : "border-white/30 bg-black/20 text-white hover:bg-black/30"
                }
              `}
            >
              {isFollowing(artist.id) ? "Following" : "Follow"}
            </button>
          </div>
        </div>
      </div>

      <section className="mb-12 max-w-2xl">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-white/40">About</h2>
        <p className="text-sm leading-relaxed text-white/70">{artist.bio}</p>
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Popular</h2>
        <TrackList tracks={popularPlayerTracks} />
      </section>

      <Row
        title="Discography"
        viewAllHref="/home/music/browse/albums"
        items={albums}
        renderItem={(album) => <AlbumCard album={album} />}
        itemWidthClassName="w-[180px]"
      />

      {similarArtists.length > 0 && (
        <Row
          title="Similar Artists"
          viewAllHref="/home/music/browse/artists"
          items={similarArtists}
          renderItem={(similarArtist) => <ArtistCard artist={similarArtist} />}
          itemWidthClassName="w-[160px]"
        />
      )}
    </>
  );
}
