"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cleanTitle, lookupMetadata } from "@/lib/lyrics/cleanTitle";
import type { RealAlbum, RealArtist, RealTrack } from "@/lib/jellyfin/musicMappers";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import MobileMusicHud from "@/components/music/MobileMusicHud";
import RealArtistCard from "@/components/music/RealArtistCard";
import RediscoverShelf from "@/components/music/RediscoverShelf";
import TrackArt from "@/components/music/TrackArt";
import { PauseIcon, PlayIcon, ShuffleIcon } from "@/components/music/icons";
import { useShuffleLikedTracks } from "@/lib/hooks/useShuffleLikedTracks";

interface MobileMusicHomeProps {
  recentTracks: RealTrack[];
  rediscoverTracks: RealTrack[];
  followedArtists: RealArtist[];
  libraryArtists: RealArtist[];
  genres: { id: string; name: string }[];
  featuredPlaylist: ReactNode;
  releases: RealAlbum[];
  releaseSort: "new" | "added";
  loading: boolean;
  unavailable: boolean;
}

const genreColors = [
  "bg-[#392044] text-[#F0B8FF]",
  "bg-[#143833] text-[#97E9D1]",
  "bg-[#4A261A] text-[#FFC298]",
  "bg-[#222F4D] text-[#B6C8FF]",
  "bg-[#482237] text-[#F7AFCA]",
  "bg-[#36331A] text-[#F1DA8C]",
] as const;

export default function MobileMusicHome({ recentTracks, rediscoverTracks, followedArtists, libraryArtists, genres, featuredPlaylist, releases, releaseSort, loading, unavailable }: MobileMusicHomeProps) {
  const { currentTrack, isPlaying, playTrack, playShuffledQueue, togglePlayPause } = useMusicPlayer();
  const { status: likedStatus, shuffleLiked } = useShuffleLikedTracks(playShuffledQueue);
  const releaseLabel = releaseSort === "new" ? "New Releases" : "Recently Added";
  const hasFollowedArtists = followedArtists.length > 0;
  const artistShelf = hasFollowedArtists ? followedArtists : libraryArtists;

  return (
    <div className="hidden space-y-6 pb-5 hud:block">
      <div className="space-y-3">
        <h1 className="font-sans text-4xl leading-none font-semibold tracking-[-0.06em]">Music</h1>
        <button type="button" onClick={() => void shuffleLiked()} disabled={likedStatus === "loading"}
          className="flex min-h-11 w-fit items-center gap-2 rounded-full border border-[#F3C969]/35 bg-[#F3C969]/12 px-4 text-sm font-semibold text-[#F3C969] transition hover:bg-[#F3C969]/20 focus-visible:outline-2 focus-visible:outline-[#F3C969] disabled:opacity-65">
          <ShuffleIcon className="size-4" />
          {likedStatus === "loading" ? "Loading liked songs…" : "Shuffle Liked Songs"}
        </button>
        {likedStatus === "empty" && <p role="status" className="text-sm text-white/70">Like a song to shuffle your favorites.</p>}
        {likedStatus === "error" && <p role="status" className="text-sm text-red-200">Liked songs couldn’t load. Try again.</p>}
        <MobileMusicHud />
      </div>

      {recentTracks.length > 0 && (
        <section aria-labelledby="mobile-recent">
          <h2 id="mobile-recent" className="mb-3 text-xl font-semibold tracking-tight">Recently Played</h2>
          <ul className="grid gap-2 min-[360px]:grid-cols-2">
            {recentTracks.slice(0, 6).map((track) => {
              const { title, artist } = lookupMetadata(track.title, track.artistName ?? "");
              const active = currentTrack?.id === track.id;
              const playing = active && isPlaying;
              return (
                <li key={track.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => active ? togglePlayPause() : playTrack(track, recentTracks)}
                    aria-label={`${playing ? "Pause" : "Play"} ${title}`}
                    className={`flex min-h-14 w-full items-center gap-2 rounded-md py-1 pr-2 pl-1 text-left focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${active ? "bg-[#D4AF37]/15" : "bg-neutral-900 active:bg-neutral-800"}`}
                  >
                    <TrackArt albumId={track.albumId} title={title} className="size-9 shrink-0 rounded-sm! border-0! text-xs" />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[13px] font-medium ${active ? "text-[#F3C969]" : "text-white"}`}>{title}</span>
                      {artist && <span className="block truncate text-xs text-white/60">{artist}</span>}
                    </span>
                    {playing ? <PauseIcon className="size-3 shrink-0 text-[#F3C969]" /> : <PlayIcon className="size-3 shrink-0 text-white/70" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <RediscoverShelf tracks={rediscoverTracks} />

      {artistShelf.length > 0 && (
        <section aria-labelledby="mobile-artists">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="mobile-artists" className="text-xl font-semibold tracking-tight">
              Browse Artists
            </h2>
            <Link href="/home/music/browse/artists" className="inline-flex min-h-11 shrink-0 items-center rounded text-sm text-[#D4AF37] focus-visible:outline-2">
              View all <span aria-hidden className="ml-1">→</span>
            </Link>
          </div>
          <ul className="-mx-4 flex snap-x gap-4 overflow-x-auto overscroll-x-contain px-4 pb-2 scroll-px-4 [scrollbar-width:none]">
            {artistShelf.slice(0, 10).map((artist) => (
              <li key={artist.id} className="w-[5.5rem] shrink-0 snap-start"><RealArtistCard artist={artist} compact /></li>
            ))}
          </ul>
        </section>
      )}

      {releases.length > 0 && (
        <section aria-labelledby="mobile-releases">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="mobile-releases" className="text-xl font-semibold tracking-tight">{releaseLabel}</h2>
            <Link href={`/home/music/browse/albums?sort=${releaseSort}`} className="inline-flex min-h-11 shrink-0 items-center text-sm text-[#D4AF37]">View all <span className="ml-1" aria-hidden>→</span></Link>
          </div>
          <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 scroll-px-4 [scrollbar-width:none]">
            {releases.slice(0, 8).map((album) => (
              <li key={album.id} className="w-[clamp(7.75rem,39vw,10rem)] shrink-0 snap-start">
                <Link href={`/home/music/album/${album.id}`} className="block rounded-lg focus-visible:outline-2 focus-visible:outline-[#D4AF37]">
                  <TrackArt albumId={album.id} title={album.title} className="aspect-square border-0! text-3xl" />
                  <p className="mt-2 truncate text-sm font-medium">{cleanTitle(album.title)}</p>
                  {album.artistName && <p className="truncate text-xs text-white/60">{album.artistName}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {genres.length > 0 && (
        <section aria-labelledby="mobile-genres">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 id="mobile-genres" className="text-xl font-semibold tracking-tight">Browse Genres</h2>
            <Link href="/home/music/browse/genres" className="inline-flex min-h-11 shrink-0 items-center rounded text-sm text-[#D4AF37] focus-visible:outline-2">
              View all <span aria-hidden className="ml-1">→</span>
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-3">
            {genres.slice(0, genreColors.length).map((genre, index) => (
              <li key={genre.id} className="min-w-0">
                <Link href={`/home/music/genre/${genre.id}`} className={`relative isolate flex min-h-24 items-end justify-between gap-2 overflow-hidden rounded-xl px-3.5 pt-6 pb-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${genreColors[index]}`}>
                  <span aria-hidden className="pointer-events-none absolute -top-14 -right-12 -z-10 size-40 rounded-full border border-current opacity-25 [background:repeating-radial-gradient(circle,transparent_0_6px,currentColor_7px_8px,transparent_9px_12px)]" />
                  <span className="min-w-0 wrap-break-word text-base leading-tight font-semibold tracking-tight text-white">{genre.name}</span>
                  <span aria-hidden className="mb-0.5 shrink-0 text-base leading-none">↗</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {featuredPlaylist}

      {releases.length === 0 && recentTracks.length === 0 && artistShelf.length === 0 && genres.length === 0 && (
        <p role="status" className="py-10 text-sm text-white/65">
          {loading ? "Loading your music…" : unavailable ? "Music couldn’t load. Try refreshing." : "Your music will appear here once it’s added to the library."}
        </p>
      )}

    </div>
  );
}
