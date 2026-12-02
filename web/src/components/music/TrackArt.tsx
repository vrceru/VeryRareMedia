"use client";

import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";

interface TrackArtProps {
  albumId?: string;
  title: string;
  className?: string;
}

export default function TrackArt({ albumId, title, className }: TrackArtProps) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks(
    albumId ? [`/api/jellyfin/image/${albumId}`] : []
  );

  const showFallback = !albumId || exhausted;

  return (
    <div
      className={`
        relative
        overflow-hidden
        rounded-lg
        border
        border-white/10
        bg-gradient-to-br
        ${cardGradientFor(albumId ?? title)}
        ${className ?? ""}
      `}
    >
      {!showFallback && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={attachRef}
          src={src}
          alt=""
          onError={onError}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {showFallback && (
        <div className="absolute inset-0 flex items-center justify-center font-semibold text-white/10">
          {initialsFor(title)}
        </div>
      )}
    </div>
  );
}
