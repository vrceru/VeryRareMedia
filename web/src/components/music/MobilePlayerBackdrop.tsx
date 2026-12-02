"use client";

import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";

interface MobilePlayerBackdropProps {
  albumId?: string;
  trackId: string;
  mode: "artwork" | "lyrics" | "queue";
}

export default function MobilePlayerBackdrop({ albumId, trackId, mode }: MobilePlayerBackdropProps) {
  const artworkIds = albumId && albumId !== trackId ? [albumId, trackId] : [trackId];
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks(
    artworkIds.map((id) => `/api/jellyfin/image/${encodeURIComponent(id)}`)
  );

  if (exhausted) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 isolate overflow-hidden sm:hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={attachRef}
        src={src}
        alt=""
        onError={onError}
        className={`absolute inset-x-0 top-0 h-[min(71%,145vw)] w-full object-cover object-center saturate-[1.18] [mask-image:linear-gradient(black_66%,transparent)] ${mode === "artwork" ? "scale-110 blur-xl" : ""}`}
      />
      <div className={`absolute inset-0 ${mode === "lyrics"
        ? "bg-[linear-gradient(180deg,rgba(0,0,0,.64)_0%,rgba(0,0,0,.2)_15%,rgba(0,0,0,.65)_34%,rgba(0,0,0,.76)_55%,rgba(0,0,0,.48)_69%,#070605_100%)]"
        : "bg-linear-to-b from-black/60 via-black/65 to-[#070605]"}`} />
    </div>
  );
}
