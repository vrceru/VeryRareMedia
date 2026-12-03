"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { heroBackdropFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import { useMusicResource } from "@/lib/hooks/useMusicResource";
import MusicDetailStatus from "@/components/music/MusicDetailStatus";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import TrackList from "@/components/music/TrackList";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { useFollowedArtists } from "@/components/music/useFollowedArtists";
import { PlayIcon, ShuffleIcon } from "@/components/music/icons";
import type { RealAlbum, RealArtist, RealTrack } from "@/lib/jellyfin/musicMappers";

interface ArtistDetail {
  artist: RealArtist;
  albums: RealAlbum[];
  tracks: RealTrack[];
  tracksUnavailable: boolean;
}

const buttonClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#F3C969] disabled:opacity-50";
const secondaryClass = `${buttonClass} border border-white/25 bg-black/30 text-white backdrop-blur-md hover:bg-white/15`;

function ArtistArtwork({ id }: { id: string }) {
  const image = `/api/jellyfin/image/${encodeURIComponent(id)}`;
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`${image}?type=Backdrop`, image]);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundImage: heroBackdropFor(id) }}>
      {!exhausted && (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={attachRef} src={src} alt="" onError={onError} className="h-full w-full object-cover object-[center_35%]" />
      )}
      <div className="absolute inset-0 bg-linear-to-t from-black via-black/50 to-black/10" />
    </div>
  );
}

function ArtistUniverse({ artist, albums, tracks, tracksUnavailable }: ArtistDetail) {
  const { isFollowing, toggleFollow, saving, status, error } = useFollowedArtists();
  const following = isFollowing(artist.id);
  const { playQueue, playShuffledQueue } = useMusicPlayer();
  const latest = albums[0];

  return (
    <div className="space-y-8 pb-6 sm:space-y-12">
      <header className="relative isolate flex min-h-[clamp(16rem,44dvh,27rem)] items-end overflow-hidden rounded-3xl border border-white/10 bg-black hud:-mx-4 hud:rounded-none hud:border-x-0">
        <ArtistArtwork key={artist.id} id={artist.id} />
        <div className="relative w-full px-5 pt-28 pb-5 sm:px-8 sm:pb-8">
          <h1 className="wrap-break-word text-balance text-[clamp(2.4rem,8vw,5.5rem)] leading-[.98] font-bold tracking-[-0.055em] text-white">{artist.name}</h1>
          {artist.genres.length > 0 && <p className="mt-2 max-w-xl text-sm text-white/80">{artist.genres.join(" · ")}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {tracks.length > 0 ? (
              <>
                <button type="button" onClick={() => playQueue(tracks)} className={`${buttonClass} bg-white text-black hover:bg-[#F3C969]`}>
                  <PlayIcon className="size-4" /> Play
                </button>
                <button type="button" onClick={() => playShuffledQueue(tracks)} className={secondaryClass}>
                  <ShuffleIcon className="size-4" /> Shuffle
                </button>
              </>
            ) : latest && (
              <Link href={`/home/music/album/${encodeURIComponent(latest.id)}`} className={secondaryClass}>Open latest release</Link>
            )}
            <button type="button" aria-pressed={following} disabled={saving || status !== "ready"} onClick={() => void toggleFollow(artist.id)}
              className={`${secondaryClass} aria-pressed:border-[#F3C969]/45 aria-pressed:text-[#F3C969]`}>
              {following ? "Following" : "Follow"}
            </button>
          </div>
          {error && <p role="status" className="mt-2 text-sm text-red-200">Couldn’t update this artist. Try again.</p>}
        </div>
      </header>

      {(tracks.length > 0 || tracksUnavailable) && (
        <section aria-label="Artist tracks">
          <h2 className="mb-3 text-xl font-semibold text-white">Tracks</h2>
          {tracksUnavailable
            ? <p className="text-sm text-white/65">Tracks couldn’t load.</p>
            : <TrackList tracks={tracks} showAlbum />}
        </section>
      )}

      {albums.length > 0 && (
        <section aria-label="Discography">
          <h2 className="mb-3 text-xl font-semibold text-white">Discography</h2>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]">
            {albums.map((album) => (
              <li key={album.id} className="min-w-0">
                <RealAlbumCard album={album} />
                {album.year && <p className="mt-1 text-xs text-white/55">{album.year}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {artist.overview?.trim() && (
        <section aria-label="Artist biography" className="max-w-2xl">
          <h2 className="mb-2 text-xl font-semibold text-white">About {artist.name}</h2>
          <p className="text-sm leading-relaxed whitespace-pre-line text-white/75">{artist.overview}</p>
        </section>
      )}
    </div>
  );
}

export default function ArtistDetailPage() {
  const { artistId } = useParams<{ artistId: string }>();
  const result = useMusicResource<ArtistDetail>(`/api/jellyfin/music/artist/${encodeURIComponent(artistId)}`);
  if (result.status !== "ready") return <MusicDetailStatus item="Artist" status={result.status} />;
  return <ArtistUniverse {...result.data} />;
}
