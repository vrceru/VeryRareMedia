"use client";

import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import ViewAllToolbar from "@/components/music/ViewAllToolbar";
import Pagination from "@/components/music/Pagination";
import AlbumCard from "@/components/music/AlbumCard";
import ArtistCard from "@/components/music/ArtistCard";
import PlaylistCard from "@/components/music/PlaylistCard";
import GenreTile from "@/components/music/GenreTile";
import {
  MOCK_ALBUMS,
  MOCK_ARTISTS,
  MOCK_PLAYLISTS,
  MUSIC_GENRES,
  filterAlbums,
  filterArtists,
  filterGenres,
  filterPlaylists,
  getAlbumsForDecade,
  getMoodForAlbum,
  type MusicSortOption,
} from "@/lib/music";

const PAGE_SIZE = 18;

const TYPE_LABELS: Record<string, string> = {
  albums: "Albums",
  artists: "Artists",
  genres: "Genres",
  playlists: "Playlists",
};

export default function MusicViewAllPage() {
  const { type } = useParams<{ type: string }>();
  const searchParams = useSearchParams();
  const moodParam = searchParams.get("mood");
  const decadeParam = searchParams.get("decade");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<MusicSortOption>("title-asc");
  const [genreFilter, setGenreFilter] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filterKey = `${type}:${query}:${sort}:${genreFilter}`;
  const [syncedFilterKey, setSyncedFilterKey] = useState(filterKey);
  if (filterKey !== syncedFilterKey) {
    setSyncedFilterKey(filterKey);
    setVisibleCount(PAGE_SIZE);
  }

  const showGenreFilter = type === "albums" || type === "artists";
  const label = TYPE_LABELS[type] ?? "Browse";
  const activeParamLabel = moodParam ?? decadeParam;

  const albums = useMemo(() => {
    if (type !== "albums") return [];

    let base = MOCK_ALBUMS;

    if (moodParam) {
      base = base.filter((album) => getMoodForAlbum(album) === moodParam);
    }

    if (decadeParam) {
      const decadeIds = new Set(getAlbumsForDecade(decadeParam).map((album) => album.id));
      base = base.filter((album) => decadeIds.has(album.id));
    }

    return filterAlbums(base, { query, genreId: genreFilter, sort });
  }, [type, query, genreFilter, sort, moodParam, decadeParam]);
  const artists = useMemo(
    () => (type === "artists" ? filterArtists(MOCK_ARTISTS, { query, genreId: genreFilter, sort }) : []),
    [type, query, genreFilter, sort]
  );
  const genres = useMemo(
    () => (type === "genres" ? filterGenres(MUSIC_GENRES, { query, sort }) : []),
    [type, query, sort]
  );
  const playlists = useMemo(
    () => (type === "playlists" ? filterPlaylists(MOCK_PLAYLISTS, { query, sort }) : []),
    [type, query, sort]
  );

  const totalCount =
    type === "albums"
      ? albums.length
      : type === "artists"
        ? artists.length
        : type === "genres"
          ? genres.length
          : type === "playlists"
            ? playlists.length
            : 0;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          All {label}
          {activeParamLabel ? ` · ${activeParamLabel}` : ""}
        </h1>

        {activeParamLabel && (
          <Link
            href={`/home/music/browse/${type}`}
            className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60 transition hover:text-white"
          >
            Clear filter ✕
          </Link>
        )}
      </div>

      <ViewAllToolbar
        query={query}
        onQueryChange={setQuery}
        sort={sort}
        onSortChange={setSort}
        genreFilter={showGenreFilter ? genreFilter : undefined}
        onGenreFilterChange={showGenreFilter ? setGenreFilter : undefined}
        genres={showGenreFilter ? MUSIC_GENRES : undefined}
        placeholder={`Search ${label.toLowerCase()}...`}
      />

      {totalCount === 0 ? (
        <div
          className="
            flex
            min-h-[300px]
            items-center
            justify-center
            rounded-2xl
            border
            border-white/10
            text-white/40
          "
        >
          No results match your search.
        </div>
      ) : (
        <div
          className={`
            grid
            grid-cols-2
            gap-5
            sm:grid-cols-3
            md:grid-cols-4
            ${type === "genres" ? "lg:grid-cols-4" : "lg:grid-cols-5 xl:grid-cols-6"}
          `}
        >
          {type === "albums" &&
            albums.slice(0, visibleCount).map((album) => <AlbumCard key={album.id} album={album} />)}
          {type === "artists" &&
            artists.slice(0, visibleCount).map((artist) => <ArtistCard key={artist.id} artist={artist} />)}
          {type === "genres" &&
            genres.slice(0, visibleCount).map((genre) => <GenreTile key={genre.id} genre={genre} />)}
          {type === "playlists" &&
            playlists.slice(0, visibleCount).map((playlist) => (
              <PlaylistCard key={playlist.id} playlist={playlist} />
            ))}
        </div>
      )}

      <Pagination
        visibleCount={Math.min(visibleCount, totalCount)}
        total={totalCount}
        onLoadMore={() => setVisibleCount((count) => count + PAGE_SIZE)}
      />
    </>
  );
}
