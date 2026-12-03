"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Row from "@/components/media/browse/Row";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import RealArtistCard from "@/components/music/RealArtistCard";
import type { RealPlaylist } from "@/lib/jellyfin/musicMappers";
import RealPlaylistCard from "@/components/music/RealPlaylistCard";
import RecentTrackCard from "@/components/music/RecentTrackCard";
import LinkTile from "@/components/music/LinkTile";
import ComingSoonTile from "@/components/music/ComingSoonTile";
import MobileMusicHome from "@/components/music/MobileMusicHome";
import RediscoverShelf from "@/components/music/RediscoverShelf";
import HottestPlaylist from "@/components/music/HottestPlaylist";
import { useHottestPlaylist } from "@/lib/hooks/useHottestPlaylist";
import { useMusicResource } from "@/lib/hooks/useMusicResource";
import { distinctArtistNames } from "@/lib/musicBrowse";
import { useFollowedArtists } from "@/components/music/useFollowedArtists";
import type { RealAlbum, RealArtist, RealTrack } from "@/lib/jellyfin/musicMappers";

interface RealGenre {
  id: string;
  name: string;
}

export default function MusicHomePage() {
  const { artists: followedArtists } = useFollowedArtists();
  const hottest = useHottestPlaylist();

  const added = useMusicResource<{ albums: RealAlbum[] }>("/api/jellyfin/music/albums");
  const releases = useMusicResource<{ albums: RealAlbum[] }>("/api/jellyfin/music/albums?sort=new");
  const history = useMusicResource<{ tracks: RealTrack[] }>("/api/jellyfin/music/recently-played");
  const olderHistory = useMusicResource<{ tracks: RealTrack[] }>("/api/jellyfin/music/recently-played?view=rediscover");
  const recentlyAdded = added.status === "ready" ? added.data.albums : [];
  const newReleases = releases.status === "ready" ? releases.data.albums : [];
  const recentTracks = history.status === "ready" ? history.data.tracks : [];
  const rediscoverTracks = olderHistory.status === "ready"
    ? olderHistory.data.tracks.filter((track) => !recentTracks.some((recent) => recent.id === track.id))
    : [];
  const [popularAlbums, setPopularAlbums] = useState<RealAlbum[]>([]);
  const [artists, setArtists] = useState<RealArtist[]>([]);
  const [genres, setGenres] = useState<RealGenre[]>([]);
  const [playlists, setPlaylists] = useState<RealPlaylist[]>([]);

  useEffect(() => {
    fetch("/api/jellyfin/music/albums?sort=popular")
      .then((res) => (res.ok ? res.json() : { albums: [] }))
      .then((data: { albums: RealAlbum[] }) => setPopularAlbums(data.albums))
      .catch(() => setPopularAlbums([]));

    fetch("/api/jellyfin/music/artists")
      .then((res) => (res.ok ? res.json() : { artists: [] }))
      .then((data: { artists: RealArtist[] }) => setArtists(data.artists))
      .catch(() => setArtists([]));

    fetch("/api/jellyfin/music/genres")
      .then((res) => (res.ok ? res.json() : { genres: [] }))
      .then((data: { genres: RealGenre[] }) => setGenres(data.genres))
      .catch(() => setGenres([]));

    fetch("/api/jellyfin/music/playlists")
      .then((res) => (res.ok ? res.json() : { playlists: [] }))
      .then((data: { playlists: RealPlaylist[] }) => setPlaylists(data.playlists))
      .catch(() => setPlaylists([]));

  }, []);

  return (
    <>
      <MobileMusicHome
        recentTracks={recentTracks}
        rediscoverTracks={rediscoverTracks}
        followedArtists={followedArtists}
        libraryArtists={distinctArtistNames(artists)}
        genres={genres}
        featuredPlaylist={<HottestPlaylist {...hottest} />}
        releases={newReleases.length ? newReleases : recentlyAdded}
        releaseSort={newReleases.length ? "new" : "added"}
        loading={[added.status, releases.status, history.status].includes("loading")}
        unavailable={[added.status, releases.status, history.status].includes("error")}
      />
      <div className="hud:hidden">
      {recentlyAdded.length > 0 && (
        <Row title="Recently Added" viewAllHref="/home/music/browse/albums?sort=added" itemWidthClassName="w-[180px]">
          {recentlyAdded.map((album) => (
            <RealAlbumCard key={album.id} album={album} />
          ))}
        </Row>
      )}

      {artists.length > 0 && (
        <Row title="Artists" viewAllHref="/home/music/browse/artists" itemWidthClassName="w-[160px]">
          {artists.map((artist) => (
            <RealArtistCard key={artist.id} artist={artist} />
          ))}
        </Row>
      )}

      {followedArtists.length > 0 && (
        <Row title="Artists You Follow" viewAllHref="/home/music/library?mode=following" itemWidthClassName="w-[160px]">
          {followedArtists.map((artist) => (
            <RealArtistCard key={artist.id} artist={artist} />
          ))}
        </Row>
      )}

      {recentTracks.length > 0 && (
        <Row title="Recently Played" viewAllHref="/home/music/library" itemWidthClassName="w-[180px]">
          {recentTracks.map((track) => (
            <RecentTrackCard key={track.id} track={track} queue={recentTracks} />
          ))}
        </Row>
      )}

      {rediscoverTracks.length > 0 && <div className="mb-8"><RediscoverShelf tracks={rediscoverTracks} /></div>}

      {newReleases.length > 0 && (
        <Row title="New Releases" viewAllHref="/home/music/browse/albums?sort=new" itemWidthClassName="w-[180px]">
          {newReleases.map((album) => (
            <RealAlbumCard key={album.id} album={album} />
          ))}
        </Row>
      )}

      {popularAlbums.length > 0 && (
        <Row title="Popular Albums" viewAllHref="/home/music/browse/albums?sort=popular" itemWidthClassName="w-[180px]">
          {popularAlbums.map((album) => (
            <RealAlbumCard key={album.id} album={album} />
          ))}
        </Row>
      )}

      {playlists.length > 0 && (
        <Row title="Playlists" viewAllHref="/home/music/browse/playlists" itemWidthClassName="w-[180px]">
          {playlists.map((playlist) => (
            <RealPlaylistCard key={playlist.id} playlist={playlist} />
          ))}
        </Row>
      )}

      {genres.length > 0 && (
        <section className="mb-12">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-2xl font-semibold tracking-tight">Browse Genres</h2>

            <Link
              href="/home/music/browse/genres"
              className="text-sm font-medium text-white/60 transition hover:text-[#D4AF37]"
            >
              View All →
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {genres.slice(0, 10).map((genre) => (
              <LinkTile
                key={genre.id}
                id={genre.id}
                title={genre.name}
                href={`/home/music/genre/${genre.id}`}
              />
            ))}
          </div>
        </section>
      )}

      <div className="mb-12"><HottestPlaylist {...hottest} /></div>

      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Coming Soon</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ComingSoonTile label="Discover Weekly" />
          <ComingSoonTile label="AI Recommendations" />
          <ComingSoonTile label="Podcasts" />
        </div>
      </section>
      </div>
    </>
  );
}
