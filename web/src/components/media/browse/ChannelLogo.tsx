"use client";

import { initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import type { LiveChannel } from "@/lib/jellyfin/liveTvMappers";

export default function ChannelLogo({
  channel,
  className,
}: {
  channel: LiveChannel;
  className?: string;
}) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${channel.id}`]);

  if (!channel.hasLogo || exhausted) {
    return (
      <div
        className={`flex items-center justify-center text-xs font-semibold text-white/70 ${className ?? ""}`}
      >
        {initialsFor(channel.name)}
      </div>
    );
  }

  return (
    // Channel logos are wide, transparently-backed brand marks — object-contain
    // keeps them from being cropped into the frames around them.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={attachRef}
      src={src}
      alt=""
      onError={onError}
      className={`object-contain p-1 ${className ?? ""}`}
    />
  );
}
