"use client";

import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";

// Extracted as-is from the previous fully-client detail page — the only part
// of the hero that genuinely needs to be a client component, since it reacts
// to image load failures.
export default function GameCoverArt({ gameId, title }: { gameId: string; title: string }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/games/image/${gameId}`]);

  return (
    <div
      className={`
        relative
        flex
        h-52
        w-52
        shrink-0
        items-center
        justify-center
        overflow-hidden
        rounded-xl
        border
        border-white/10
        bg-gradient-to-br
        text-3xl
        font-semibold
        tracking-tight
        text-white/10
        shadow-[0_10px_40px_rgba(0,0,0,0.5)]
        ${cardGradientFor(gameId)}
      `}
    >
      {!exhausted && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={attachRef}
          src={src}
          alt=""
          onError={onError}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {exhausted && initialsFor(title)}
    </div>
  );
}
