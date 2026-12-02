"use client";

import { useMusicResource } from "@/lib/hooks/useMusicResource";
import MusicDetailStatus from "@/components/music/MusicDetailStatus";
import { useParams } from "next/navigation";
import { heroBackdropFor } from "@/lib/backdrop";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import RealArtistCard from "@/components/music/RealArtistCard";
import type { RealAlbum, RealArtist } from "@/lib/jellyfin/musicMappers";

function EmptySection() {
  return (
    <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
      Nothing here yet.
    </div>
  );
}

interface GenreDetail {
  genre: { id: string; name: string };
  albums: RealAlbum[];
  artists: RealArtist[];
}

export default function GenreDetailPage() {
  const { genreId } = useParams<{ genreId: string }>();
  const result = useMusicResource<GenreDetail>(`/api/jellyfin/music/genre/${encodeURIComponent(genreId)}`);
  if (result.status !== "ready") return <MusicDetailStatus item="Genre" status={result.status} />;
  const { genre, albums, artists } = result.data;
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
        </div>
      </div>

      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold tracking-tight">Albums</h2>
        {albums.length === 0 ? (
          <EmptySection />
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {albums.map((album) => (
              <RealAlbumCard key={album.id} album={album} />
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
              <RealArtistCard key={artist.id} artist={artist} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
