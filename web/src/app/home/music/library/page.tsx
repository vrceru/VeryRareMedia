"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import LibraryModeSwitcher from "@/components/music/LibraryModeSwitcher";
import ViewAllToolbar from "@/components/music/ViewAllToolbar";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import RealArtistCard from "@/components/music/RealArtistCard";
import RealPlaylistCard from "@/components/music/RealPlaylistCard";
import LinkTile from "@/components/music/LinkTile";
import TrackList from "@/components/music/TrackList";
import { useMusicLibrary } from "@/lib/hooks/useMusicLibrary";
import { RELEASE_SORTS, TITLE_SORTS, type MusicSortOption } from "@/lib/music";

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
  const requested = searchParams.get("mode");
  const mode = requested && MODES.some((option) => option.id === requested) ? requested : "albums";
  return <LibrarySection key={mode} mode={mode} />;
}

function setMode(mode: string) {
  const url = new URL(window.location.href);
  if (url.searchParams.get("mode") === mode) return;
  url.searchParams.set("mode", mode);
  window.history.pushState(null, "", url);
}

function LibrarySection({ mode }: { mode: string }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<MusicSortOption>("title-asc");
  const [genreFilter, setGenreFilter] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  const showGenreFilter = GENRE_FILTER_MODES.has(mode);
  const { status, albums, artists, playlists, genres, tracks: likedTracks } = useMusicLibrary(mode, genreFilter, showGenreFilter);
  const sortOptions = mode === "recent" ? [] :
    ["artists", "following", "genres", "playlists"].includes(mode) ? TITLE_SORTS : RELEASE_SORTS;
  const ready = status === "ready";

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
    return sortByTitle(playlists.filter((playlist) => !q || playlist.title.toLowerCase().includes(q)), sort);
  }, [playlists, query, sort]);

  const filteredRecentAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    return albums.filter((album) => !q || album.title.toLowerCase().includes(q));
  }, [albums, query]);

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

      {mode !== "liked" && (
        <ViewAllToolbar
          query={query}
          onQueryChange={setQuery}
          sort={sort}
          onSortChange={setSort}
          sortOptions={sortOptions}
          genreFilter={showGenreFilter ? genreFilter : undefined}
          onGenreFilterChange={showGenreFilter ? setGenreFilter : undefined}
          genres={showGenreFilter ? genres : undefined}
          placeholder="Search your library..."
        />
      )}

      {(status === "error" || status === "missing") && <EmptyState>Couldn’t load this library section.</EmptyState>}
      {status === "loading" && <EmptyState>Loading…</EmptyState>}

      {ready && mode === "liked" && (
        <>
          <p className="mb-4 -mt-2 text-sm text-white/50">
            {likedTracks.length} liked {likedTracks.length === 1 ? "song" : "songs"}
          </p>
          {likedTracks.length === 0 ? (
            <EmptyState>Nothing liked yet — heart a track to save it here.</EmptyState>
          ) : (
            <TrackList tracks={likedTracks} showArtist showAlbum />
          )}
        </>
      )}

      {ready && mode === "albums" && (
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

      {ready && mode === "artists" && (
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

      {ready && mode === "following" &&
        (filteredArtists.length === 0 ? (
          <EmptyState>You aren&apos;t following any artists yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredArtists.map((artist) => (
              <RealArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        ))}

      {ready && mode === "genres" && (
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

      {ready && mode === "playlists" && (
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

      {ready && mode === "recent" && (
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

      {ready && mode === "favorites" && (
        filteredAlbums.length === 0 ? (
          <EmptyState>Nothing favorited yet.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredAlbums.map((album) => (
              <RealAlbumCard key={album.id} album={album} />
            ))}
          </div>
        )
      )}

      {ready && mode === "years" && (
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
