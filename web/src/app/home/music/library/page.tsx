"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import LibraryModeSwitcher from "@/components/music/LibraryModeSwitcher";
import ViewAllToolbar from "@/components/music/ViewAllToolbar";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import RealArtistCard from "@/components/music/RealArtistCard";
import RealPlaylistCard, { type RealPlaylist } from "@/components/music/RealPlaylistCard";
import LinkTile from "@/components/music/LinkTile";
import TrackList from "@/components/music/TrackList";
import { useFollowedArtists } from "@/components/music/useFollowedArtists";
import type { PlayerTrack } from "@/components/music/MusicPlayerContext";
import type { RealAlbum, RealArtist, RealTrack } from "@/lib/jellyfin/musicMappers";
import type { MusicSortOption } from "@/lib/music";

interface RealGenre {
  id: string;
  name: string;
}

const MODES = [
  { id: "liked", label: "Liked Songs" },
  { id: "albums", label: "Albums" },
  { id: "artists", label: "Artists" },
  { id: "following", label: "Following" },
  { id: "genres", label: "Genres" },
  { id: "playlists", label: "Playlists" },
  { id: "recent", label: "Recently Added" },
  { id: "favorites", label: "Favorites" },
  { id: "years", label: "Years" },
];

const GENRE_FILTER_MODES = new Set(["albums", "artists", "following", "recent"]);

function chipClass(active: boolean) {
  return `
    rounded-full
    border
    px-4
    py-2
    text-sm
    font-medium
    transition
    ${
      active
        ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]"
        : "border-white/10 bg-white/5 text-white/60 hover:text-white"
    }
  `;
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
      {children}
    </div>
  );
}

function sortByTitle<T extends { title: string; year?: number }>(items: T[], sort: MusicSortOption): T[] {
  const sorted = [...items];
  if (sort === "title-asc") return sorted.sort((a, b) => a.title.localeCompare(b.title));
  if (sort === "title-desc") return sorted.sort((a, b) => b.title.localeCompare(a.title));
  if (sort === "newest") return sorted.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  return sorted.sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
}

export default function MusicLibraryPage() {
  return (
    <Suspense fallback={null}>
      <MusicLibraryContent />
    </Suspense>
  );
}

function MusicLibraryContent() {
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode");
  const [mode, setMode] = useState(
    initialMode && MODES.some((m) => m.id === initialMode) ? initialMode : "albums"
  );
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<MusicSortOption>("title-asc");
  const [genreFilter, setGenreFilter] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  const [albums, setAlbums] = useState<RealAlbum[]>([]);
  const [artists, setArtists] = useState<RealArtist[]>([]);
  const [genres, setGenres] = useState<RealGenre[]>([]);
  const [playlists, setPlaylists] = useState<RealPlaylist[]>([]);
  const [recentAlbums, setRecentAlbums] = useState<RealAlbum[]>([]);
  const [favoriteAlbums, setFavoriteAlbums] = useState<RealAlbum[]>([]);
  const [likedTracks, setLikedTracks] = useState<RealTrack[]>([]);
  const [loading, setLoading] = useState(true);

  const { followedIds } = useFollowedArtists();
  const showGenreFilter = GENRE_FILTER_MODES.has(mode);

  const loadKey = `${mode}:${genreFilter}`;
  const [syncedLoadKey, setSyncedLoadKey] = useState(loadKey);
  if (loadKey !== syncedLoadKey) {
    setSyncedLoadKey(loadKey);
    setLoading(true);
  }

  // Fetched once up front (not per-mode) since the genre filter dropdown on
  // Albums/Artists/Following/Recent needs this list regardless of which mode
  // is active, not just when "Genres" mode itself is selected.
  useEffect(() => {
    fetch("/api/jellyfin/music/genres")
      .then((res) => (res.ok ? res.json() : { genres: [] }))
      .then((data: { genres: RealGenre[] }) => setGenres(data.genres))
      .catch(() => setGenres([]));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const genreQuery = genreFilter ? `&genreId=${encodeURIComponent(genreFilter)}` : "";

    async function load() {
      if (mode === "albums" || mode === "years") {
        const res = await fetch(`/api/jellyfin/music/albums?sort=alpha&limit=300${genreQuery}`);
        const data = (await (res.ok ? res.json() : { albums: [] })) as { albums: RealAlbum[] };
        if (!cancelled) setAlbums(data.albums);
        return;
      }

      if (mode === "artists" || mode === "following") {
        const res = await fetch(`/api/jellyfin/music/artists?limit=300${genreQuery}`);
        const data = (await (res.ok ? res.json() : { artists: [] })) as { artists: RealArtist[] };
        if (!cancelled) setArtists(data.artists);
        return;
      }

      if (mode === "genres") {
        // Already loaded up front for the genre filter dropdown.
        return;
      }

      if (mode === "playlists") {
        const res = await fetch("/api/jellyfin/music/playlists");
        const data = (await (res.ok ? res.json() : { playlists: [] })) as { playlists: RealPlaylist[] };
        if (!cancelled) setPlaylists(data.playlists);
        return;
      }

      if (mode === "recent") {
        const res = await fetch(`/api/jellyfin/music/albums?sort=added&limit=100${genreQuery}`);
        const data = (await (res.ok ? res.json() : { albums: [] })) as { albums: RealAlbum[] };
        if (!cancelled) setRecentAlbums(data.albums);
        return;
      }

      if (mode === "favorites") {
        const res = await fetch("/api/jellyfin/music/favorites/albums");
        const data = (await (res.ok ? res.json() : { albums: [] })) as { albums: RealAlbum[] };
        if (!cancelled) setFavoriteAlbums(data.albums);
        return;
      }

      if (mode === "liked") {
        const res = await fetch("/api/jellyfin/music/favorites/tracks");
        const data = (await (res.ok ? res.json() : { tracks: [] })) as { tracks: RealTrack[] };
        if (!cancelled) setLikedTracks(data.tracks);
      }
    }

    load()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, genreFilter]);

  const filteredAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = albums.filter((album) => !q || album.title.toLowerCase().includes(q));
    return sortByTitle(list, sort);
  }, [albums, query, sort]);

  const filteredArtists = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = artists.filter((artist) => !q || artist.name.toLowerCase().includes(q));
    const sorted = [...list];
    if (sort === "title-desc") return sorted.sort((a, b) => b.name.localeCompare(a.name));
    return sorted.sort((a, b) => a.name.localeCompare(b.name));
  }, [artists, query, sort]);

  const followingArtists = useMemo(
    () => filteredArtists.filter((artist) => followedIds.includes(artist.id)),
    [filteredArtists, followedIds]
  );

  const filteredGenres = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = genres.filter((genre) => !q || genre.name.toLowerCase().includes(q));
    const sorted = [...list];
    return sort === "title-desc"
      ? sorted.sort((a, b) => b.name.localeCompare(a.name))
      : sorted.sort((a, b) => a.name.localeCompare(b.name));
  }, [genres, query, sort]);

  const filteredPlaylists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return playlists.filter((playlist) => !q || playlist.title.toLowerCase().includes(q));
  }, [playlists, query]);

  const filteredRecentAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recentAlbums.filter((album) => !q || album.title.toLowerCase().includes(q));
  }, [recentAlbums, query]);

  const filteredFavoriteAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortByTitle(
      favoriteAlbums.filter((album) => !q || album.title.toLowerCase().includes(q)),
      sort
    );
  }, [favoriteAlbums, query, sort]);

  const filteredLikedTracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return likedTracks.filter(
      (track) =>
        !q ||
        track.title.toLowerCase().includes(q) ||
        (track.artistName ?? "").toLowerCase().includes(q)
    );
  }, [likedTracks, query]);

  const likedPlayerTracks: PlayerTrack[] = filteredLikedTracks.map((track) => ({
    id: track.id,
    title: track.title,
    duration: track.duration,
    albumId: track.albumId,
    albumTitle: track.albumTitle,
    artistName: track.artistName,
    isFavorite: track.isFavorite,
  }));

  const years = useMemo(() => {
    const unique = new Set(albums.map((album) => album.year).filter((year): year is number => Boolean(year)));
    return Array.from(unique).sort((a, b) => b - a);
  }, [albums]);

  const activeYear = selectedYear ?? years[0] ?? null;
  const yearAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = albums.filter(
      (album) => album.year === activeYear && (!q || album.title.toLowerCase().includes(q))
    );
    return sortByTitle(list, sort);
  }, [albums, activeYear, query, sort]);

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Library</h1>

      <LibraryModeSwitcher modes={MODES} active={mode} onChange={setMode} />

      {mode !== "liked" && mode !== "genres" && mode !== "years" && (
        <ViewAllToolbar
          query={query}
          onQueryChange={setQuery}
          sort={sort}
          onSortChange={setSort}
          genreFilter={showGenreFilter ? genreFilter : undefined}
          onGenreFilterChange={showGenreFilter ? setGenreFilter : undefined}
          genres={showGenreFilter ? genres : undefined}
          placeholder="Search your library..."
        />
      )}
      {(mode === "genres" || mode === "years") && (
        <ViewAllToolbar
          query={query}
          onQueryChange={setQuery}
          sort={sort}
          onSortChange={setSort}
          placeholder="Search your library..."
        />
      )}

      {loading && <EmptyState>Loading…</EmptyState>}

      {!loading && mode === "liked" && (
        <>
          <p className="mb-4 -mt-2 text-sm text-white/50">
            {filteredLikedTracks.length} liked {filteredLikedTracks.length === 1 ? "song" : "songs"}
          </p>
          {likedPlayerTracks.length === 0 ? (
            <EmptyState>Nothing liked yet — heart a track to save it here.</EmptyState>
          ) : (
            <TrackList tracks={likedPlayerTracks} showArtist showAlbum />
          )}
        </>
      )}

      {!loading && mode === "albums" && (
        filteredAlbums.length === 0 ? (
          <EmptyState>Nothing to show here yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredAlbums.map((album) => (
              <RealAlbumCard key={album.id} album={album} />
            ))}
          </div>
        )
      )}

      {!loading && mode === "artists" && (
        filteredArtists.length === 0 ? (
          <EmptyState>Nothing to show here yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredArtists.map((artist) => (
              <RealArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        )
      )}

      {!loading && mode === "following" &&
        (followingArtists.length === 0 ? (
          <EmptyState>You aren&apos;t following any artists yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {followingArtists.map((artist) => (
              <RealArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        ))}

      {!loading && mode === "genres" && (
        filteredGenres.length === 0 ? (
          <EmptyState>Nothing to show here yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {filteredGenres.map((genre) => (
              <LinkTile
                key={genre.id}
                id={genre.id}
                title={genre.name}
                href={`/home/music/genre/${genre.id}`}
              />
            ))}
          </div>
        )
      )}

      {!loading && mode === "playlists" && (
        filteredPlaylists.length === 0 ? (
          <EmptyState>Nothing to show here yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredPlaylists.map((playlist) => (
              <RealPlaylistCard key={playlist.id} playlist={playlist} />
            ))}
          </div>
        )
      )}

      {!loading && mode === "recent" && (
        filteredRecentAlbums.length === 0 ? (
          <EmptyState>Nothing to show here yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredRecentAlbums.map((album) => (
              <RealAlbumCard key={album.id} album={album} />
            ))}
          </div>
        )
      )}

      {!loading && mode === "favorites" && (
        filteredFavoriteAlbums.length === 0 ? (
          <EmptyState>Nothing favorited yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredFavoriteAlbums.map((album) => (
              <RealAlbumCard key={album.id} album={album} />
            ))}
          </div>
        )
      )}

      {!loading && mode === "years" && (
        years.length === 0 ? (
          <EmptyState>Nothing to show here yet.</EmptyState>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap gap-2">
              {years.map((year) => (
                <button
                  key={year}
                  onClick={() => setSelectedYear(year)}
                  className={chipClass(activeYear === year)}
                >
                  {year}
                </button>
              ))}
            </div>
            {yearAlbums.length === 0 ? (
              <EmptyState>Nothing to show here yet.</EmptyState>
            ) : (
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {yearAlbums.map((album) => (
                  <RealAlbumCard key={album.id} album={album} />
                ))}
              </div>
            )}
          </>
        )
      )}
    </>
  );
}
