"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Row from "@/components/media/browse/Row";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import RealArtistCard from "@/components/music/RealArtistCard";
import RealPlaylistCard, { type RealPlaylist } from "@/components/music/RealPlaylistCard";
import RecentTrackCard from "@/components/music/RecentTrackCard";
import LinkTile from "@/components/music/LinkTile";
import ComingSoonTile from "@/components/music/ComingSoonTile";
import { useFollowedArtists } from "@/components/music/useFollowedArtists";
import type { PlayerTrack } from "@/components/music/MusicPlayerContext";
import type { RealAlbum, RealArtist, RealTrack } from "@/lib/jellyfin/musicMappers";

interface RealGenre {
  id: string;
  name: string;
}

function toPlayerTracks(tracks: RealTrack[]): PlayerTrack[] {
  return tracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
    albumId: track.albumId,
    albumTitle: track.albumTitle,
    artistName: track.artistName,
  }));
}

export default function MusicHomePage() {
  const { followedIds } = useFollowedArtists();

  const [recentlyAdded, setRecentlyAdded] = useState<RealAlbum[]>([]);
  const [newReleases, setNewReleases] = useState<RealAlbum[]>([]);
  const [popularAlbums, setPopularAlbums] = useState<RealAlbum[]>([]);
  const [artists, setArtists] = useState<RealArtist[]>([]);
  const [genres, setGenres] = useState<RealGenre[]>([]);
  const [playlists, setPlaylists] = useState<RealPlaylist[]>([]);
  const [recentTracks, setRecentTracks] = useState<RealTrack[]>([]);

  useEffect(() => {
    fetch("/api/jellyfin/music/albums")
      .then((res) => (res.ok ? res.json() : { albums: [] }))
      .then((data: { albums: RealAlbum[] }) => setRecentlyAdded(data.albums))
      .catch(() => setRecentlyAdded([]));

    fetch("/api/jellyfin/music/albums?sort=new")
      .then((res) => (res.ok ? res.json() : { albums: [] }))
      .then((data: { albums: RealAlbum[] }) => setNewReleases(data.albums))
      .catch(() => setNewReleases([]));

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

    fetch("/api/jellyfin/music/recently-played")
      .then((res) => (res.ok ? res.json() : { tracks: [] }))
      .then((data: { tracks: RealTrack[] }) => setRecentTracks(data.tracks))
      .catch(() => setRecentTracks([]));
  }, []);

  const followedArtists = artists.filter((artist) => followedIds.includes(artist.id));
  const recentPlayerTracks = toPlayerTracks(recentTracks);

  return (
    <>
      {recentlyAdded.length > 0 && (
        <Row title="Recently Added" viewAllHref="/home/music/browse/albums" itemWidthClassName="w-[180px]">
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
        <Row title="Artists You Follow" viewAllHref="/home/music/browse/artists" itemWidthClassName="w-[160px]">
          {followedArtists.map((artist) => (
            <RealArtistCard key={artist.id} artist={artist} />
          ))}
        </Row>
      )}

      {recentPlayerTracks.length > 0 && (
        <Row title="Recently Played" viewAllHref="/home/music/library" itemWidthClassName="w-[180px]">
          {recentPlayerTracks.map((track) => (
            <RecentTrackCard key={track.id} track={track} queue={recentPlayerTracks} />
          ))}
        </Row>
      )}

      {newReleases.length > 0 && (
        <Row title="New Releases" viewAllHref="/home/music/browse/albums" itemWidthClassName="w-[180px]">
          {newReleases.map((album) => (
            <RealAlbumCard key={album.id} album={album} />
          ))}
        </Row>
      )}

      {popularAlbums.length > 0 && (
        <Row title="Popular Albums" viewAllHref="/home/music/browse/albums" itemWidthClassName="w-[180px]">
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

      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Coming Soon</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <ComingSoonTile label="Discover Weekly" />
          <ComingSoonTile label="AI Recommendations" />
          <ComingSoonTile label="Podcasts" />
        </div>
      </section>
    </>
  );
}
