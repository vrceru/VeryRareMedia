"use client";

import { Fragment, useState } from "react";
import { notFound, useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import ViewAllToolbar from "@/components/music/ViewAllToolbar";
import Pagination from "@/components/music/Pagination";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import RealArtistCard from "@/components/music/RealArtistCard";
import RealPlaylistCard from "@/components/music/RealPlaylistCard";
import LinkTile from "@/components/music/LinkTile";
import { useMusicBrowse } from "@/lib/hooks/useMusicBrowse";
import { useMusicResource } from "@/lib/hooks/useMusicResource";
import { isMusicBrowseType, type MusicBrowseType } from "@/lib/musicBrowse";
import { ALBUM_SORTS, TITLE_SORTS, type MusicSortOption } from "@/lib/music";

const LABELS = { albums: "Albums", artists: "Artists", genres: "Genres", playlists: "Playlists" };
const PANEL = "flex min-h-[300px] items-center justify-center rounded-2xl border border-white/10 text-white/40";

function BrowseResults({ type, query }: { type: MusicBrowseType; query: string }) {
  const { pages, status, count, total, retry, loadMore } = useMusicBrowse(type, query);
  return (
    <>
      {count > 0 && (
        <div className={`grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 ${type === "genres" ? "lg:grid-cols-4" : "lg:grid-cols-5 xl:grid-cols-6"}`}>
          {pages.map((page, index) => (
            <Fragment key={index}>
              {page.albums?.map((album) => <RealAlbumCard key={album.id} album={album} />)}
              {page.artists?.map((artist) => <RealArtistCard key={artist.id} artist={artist} />)}
              {page.playlists?.map((playlist) => <RealPlaylistCard key={playlist.id} playlist={playlist} />)}
              {page.genres?.map((genre) => <LinkTile key={genre.id} id={genre.id} title={genre.name} href={`/home/music/genre/${genre.id}`} />)}
            </Fragment>
          ))}
        </div>
      )}
      {status === "loading" && <div role="status" className={count ? "py-6 text-center text-white/40" : PANEL}>Loading…</div>}
      {status === "error" && <div role="status" className={PANEL}>Couldn’t load {type}. <button className="ml-2 underline" onClick={retry}>Try again</button></div>}
      {status === "ready" && (count ? <Pagination visibleCount={count} total={total} onLoadMore={loadMore} /> : <div className={PANEL}>No {type} found.</div>)}
    </>
  );
}

function Browse({ type, initialSort, mood, decade }: {
  type: MusicBrowseType;
  initialSort: MusicSortOption;
  mood: string | null;
  decade: string | null;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [genreFilter, setGenreFilter] = useState<string | null>(null);
  const canFilter = type === "albums" || type === "artists";
  const genres = useMusicResource<{ genres: { id: string; name: string }[] }>(
    canFilter ? "/api/jellyfin/music/genres?limit=500" : null
  );
  const params = new URLSearchParams({ limit: "18", query: query.trim() });
  params.set("sort", sort === "newest" ? "new" : sort.startsWith("title-") ? "alpha" : sort);
  if (sort === "title-desc") params.set("order", "desc");
  if (genreFilter) params.set("genreId", genreFilter);
  if (decade) params.set("decade", decade);
  const request = params.toString();
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">All {LABELS[type]}{(mood || decade) && ` · ${mood || decade}`}</h1>
        {(mood || decade) && <Link href={`/home/music/browse/${type}`} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/60">Clear filter ✕</Link>}
      </div>
      <ViewAllToolbar query={query} onQueryChange={setQuery} sort={sort} onSortChange={setSort}
        sortOptions={type === "albums" ? ALBUM_SORTS : TITLE_SORTS}
        genreFilter={genreFilter} onGenreFilterChange={canFilter ? setGenreFilter : undefined}
        genres={genres.status === "ready" ? genres.data.genres : undefined} placeholder={`Search ${type}...`} />
      {mood ? <div className={PANEL}>Mood filtering is unavailable for this library.</div> :
        <BrowseResults key={request} type={type} query={request} />}
    </>
  );
}

export default function MusicViewAllPage() {
  const { type } = useParams<{ type: string }>();
  const params = useSearchParams();
  if (!isMusicBrowseType(type)) notFound();
  const requestedSort = type === "albums" ? params.get("sort") : null;
  const initialSort = requestedSort === "new" ? "newest" :
    requestedSort === "added" || requestedSort === "popular" ? requestedSort : "title-asc";
  return <Browse key={`${type}:${params}`} type={type} initialSort={initialSort}
    decade={type === "albums" ? params.get("decade") : null} mood={type === "albums" ? params.get("mood") : null} />;
}
