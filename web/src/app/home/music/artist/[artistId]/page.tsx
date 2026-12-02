"use client";

import { useMusicResource } from "@/lib/hooks/useMusicResource";
import MusicDetailStatus from "@/components/music/MusicDetailStatus";
import { useParams } from "next/navigation";
import { heroBackdropFor } from "@/lib/backdrop";
import Row from "@/components/media/browse/Row";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import { useFollowedArtists } from "@/components/music/useFollowedArtists";
import { PlayIcon } from "@/components/music/icons";
import type { RealAlbum, RealArtist, RealTrack } from "@/lib/jellyfin/musicMappers";

interface ArtistDetail {
  artist: RealArtist;
  albums: RealAlbum[];
}

function RealArtistDetail({ artist, albums }: ArtistDetail) {
  const { isFollowing, toggleFollow, saving, status, error } = useFollowedArtists();
  const following = isFollowing(artist.id);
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
          isFavorite: track.isFavorite,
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
            <button
              aria-pressed={following}
              disabled={saving || status !== "ready"}
              onClick={() => toggleFollow(artist.id)}
              className={`rounded-full border px-8 py-3 text-sm font-semibold backdrop-blur-md transition disabled:opacity-50 ${
                following ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]" : "border-white/30 bg-black/20 text-white hover:bg-black/30"
              }`}
            >
              {following ? "Following" : "Follow"}
            </button>
          </div>
          {error && <p role="status" className="mt-2 text-sm text-white/60">Couldn’t update this artist. Try again.</p>}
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
  const result = useMusicResource<ArtistDetail>(`/api/jellyfin/music/artist/${encodeURIComponent(artistId)}`);
  if (result.status !== "ready") return <MusicDetailStatus item="Artist" status={result.status} />;
  return <RealArtistDetail {...result.data} />;
}
