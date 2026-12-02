"use client";

import { useMusicResource } from "@/lib/hooks/useMusicResource";
import MusicDetailStatus from "@/components/music/MusicDetailStatus";
import { useParams } from "next/navigation";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import { cleanTitle } from "@/lib/lyrics/cleanTitle";
import Row from "@/components/media/browse/Row";
import TrackList from "@/components/music/TrackList";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import { PlayIcon } from "@/components/music/icons";
import type { RealAlbum, RealTrack } from "@/lib/jellyfin/musicMappers";

interface AlbumDetail {
  album: RealAlbum;
  tracks: RealTrack[];
  similarAlbums: RealAlbum[];
}

function RealAlbumDetail({
  album,
  tracks,
  similarAlbums,
}: AlbumDetail) {
  const { playQueue } = useMusicPlayer();
  const playerTracks: PlayerTrack[] = tracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
    isFavorite: track.isFavorite,
    albumId: track.albumId ?? album.id,
    albumTitle: track.albumTitle ?? album.title,
    artistName: track.artistName ?? album.artistName,
  }));
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${album.id}`]);
  const trackCount = `${tracks.length} ${tracks.length === 1 ? "track" : "tracks"}`;
  const releaseDetails = [album.year, trackCount].filter(Boolean).join(" · ");

  return (
    <>
      <div className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end max-sm:relative max-sm:isolate max-sm:-mx-4 max-sm:-mt-4 max-sm:mb-7 max-sm:min-h-[clamp(19rem,100vw,26rem)] max-sm:justify-end max-sm:overflow-hidden max-sm:px-5 max-sm:pt-[clamp(9rem,58vw,16rem)] max-sm:pb-5">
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
            max-sm:absolute max-sm:inset-0 max-sm:-z-20 max-sm:h-full max-sm:w-full
            max-sm:rounded-none max-sm:border-0 max-sm:shadow-none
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
              className="h-full w-full object-cover max-sm:object-top"
            />
          )}

          {exhausted && (
            <div className="flex h-full items-center justify-center text-3xl font-semibold tracking-tight text-white/10">
              {initialsFor(album.title)}
            </div>
          )}
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,transparent_28%,rgba(0,0,0,.2)_44%,rgba(0,0,0,.84)_68%,#000_100%)] sm:hidden" />

        <div className="min-w-0 sm:flex-1 max-sm:text-center">
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl max-sm:text-[clamp(1.9rem,8vw,2.6rem)] max-sm:leading-tight max-sm:wrap-break-word">
            <span className="sm:hidden">{cleanTitle(album.title)}</span>
            <span className="max-sm:hidden">{album.title}</span>
          </h1>

          <p className="mt-2 text-lg text-white/70">{album.artistName ?? "Unknown Artist"}</p>

          <p className="mt-2 text-sm text-white/50 max-sm:text-white/75">
            {releaseDetails}
          </p>

          {album.genres.length > 0 && (
            <p className="mt-1 text-sm text-white/50 max-sm:hidden">{album.genres.join(", ")}</p>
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
              max-sm:min-h-12 max-sm:w-full max-sm:justify-center
            "
          >
            <PlayIcon className="h-4 w-4" />
            <span className="max-sm:hidden">Play</span>
            <span className="sm:hidden">{tracks.length === 1 ? "Play track" : "Play album"}</span>
          </button>
        </div>
      </div>

      <section className="mb-12 max-sm:mb-8">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Tracks</h2>
        <TrackList tracks={playerTracks} mobileAlbumLayout />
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
  const result = useMusicResource<AlbumDetail>(`/api/jellyfin/music/album/${encodeURIComponent(albumId)}`);
  if (result.status !== "ready") return <MusicDetailStatus item="Album" status={result.status} />;
  return <RealAlbumDetail {...result.data} />;
}
