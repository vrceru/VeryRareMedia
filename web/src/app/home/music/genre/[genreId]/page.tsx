"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { heroBackdropFor } from "@/lib/backdrop";
import AlbumCard from "@/components/music/AlbumCard";
import ArtistCard from "@/components/music/ArtistCard";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import RealArtistCard from "@/components/music/RealArtistCard";
import { getGenreById, MOCK_ALBUMS, MOCK_ARTISTS } from "@/lib/music";
import type { RealAlbum, RealArtist } from "@/lib/jellyfin/musicMappers";

function EmptySection() {
  return (
    <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
      Nothing here yet.
    </div>
  );
}

export default function GenreDetailPage() {
  const { genreId } = useParams<{ genreId: string }>();
  const genre = getGenreById(genreId);

  const [realGenre, setRealGenre] = useState<{ id: string; name: string } | null>(null);
  const [realAlbums, setRealAlbums] = useState<RealAlbum[]>([]);
  const [realArtists, setRealArtists] = useState<RealArtist[]>([]);
  const [realFailed, setRealFailed] = useState(false);

  useEffect(() => {
    if (genre) return;

    fetch(`/api/jellyfin/music/genre/${genreId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: { genre: { id: string; name: string }; albums: RealAlbum[]; artists: RealArtist[] } | null
        ) => {
          if (!data) {
            setRealFailed(true);
            return;
          }
          setRealGenre(data.genre);
          setRealAlbums(data.albums);
          setRealArtists(data.artists);
        }
      )
      .catch(() => setRealFailed(true));
  }, [genre, genreId]);

  if (!genre) {
    if (realGenre) {
      return (
        <>
          <div
            style={{ backgroundImage: heroBackdropFor(realGenre.id) }}
            className="relative mb-10 h-[220px] w-full overflow-hidden rounded-2xl border border-white/10"
          >
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
            <div className="relative flex h-full flex-col justify-end p-10">
              <h1 className="text-4xl font-semibold tracking-tight text-white md:text-5xl">
                {realGenre.name}
              </h1>
            </div>
          </div>

          <section className="mb-12">
            <h2 className="mb-4 text-2xl font-semibold tracking-tight">Albums</h2>
            {realAlbums.length === 0 ? (
              <EmptySection />
            ) : (
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {realAlbums.map((album) => (
                  <RealAlbumCard key={album.id} album={album} />
                ))}
              </div>
            )}
          </section>

          <section className="mb-12">
            <h2 className="mb-4 text-2xl font-semibold tracking-tight">Artists</h2>
            {realArtists.length === 0 ? (
              <EmptySection />
            ) : (
              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {realArtists.map((artist) => (
                  <RealArtistCard key={artist.id} artist={artist} />
                ))}
              </div>
            )}
          </section>
        </>
      );
    }

    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
        {realFailed ? "Genre not found." : "Loading…"}
      </div>
    );
  }

  const albums = MOCK_ALBUMS.filter((album) => album.genreIds.includes(genre.id));
  const artists = MOCK_ARTISTS.filter((artist) => artist.genreIds.includes(genre.id));

  return (
    <>
      <div
        style={{ backgroundImage: heroBackdropFor(genre.id) }}
        className="relative mb-10 h-[220px] w-full overflow-hidden rounded-2xl border border-white/10"
      >
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

        <div className="relative flex h-full flex-col justify-end p-10">
          <h1 className="text-4xl font-semibold tracking-tight text-white md:text-5xl">
            {genre.name}
          </h1>
          <p className="mt-2 text-white/60">{genre.description}</p>
        </div>
      </div>

      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Albums</h2>

        {albums.length === 0 ? (
          <EmptySection />
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {albums.map((album) => (
              <AlbumCard key={album.id} album={album} />
            ))}
          </div>
        )}
      </section>

      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Artists</h2>

        {artists.length === 0 ? (
          <EmptySection />
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {artists.map((artist) => (
              <ArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
