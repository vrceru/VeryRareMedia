"use client";

import LinkTile from "@/components/music/LinkTile";
import type { Genre } from "@/lib/music";

export default function GenreTile({ genre }: { genre: Genre }) {
  return (
    <LinkTile
      id={genre.id}
      title={genre.name}
      subtitle={genre.description}
      href={`/home/music/genre/${genre.id}`}
    />
  );
}
