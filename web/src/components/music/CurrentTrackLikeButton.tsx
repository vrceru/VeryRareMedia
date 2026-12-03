"use client";

import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { HeartIcon } from "@/components/music/icons";

export default function CurrentTrackLikeButton({ className = "size-11", iconClassName = "size-5" }: {
  className?: string;
  iconClassName?: string;
}) {
  const { currentTrack, currentTrackFavorite: { favorite, toggling, toggle } } = useMusicPlayer();
  if (!currentTrack) return null;
  const label = favorite ? "Remove from Liked Songs" : "Save to Liked Songs";

  return (
    <button type="button" aria-label={label} title={label} aria-pressed={favorite} disabled={toggling}
      onClick={toggle}
      className={`grid shrink-0 place-items-center rounded-full transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#F3C969] ${favorite ? "text-[#F3C969]" : "text-white/75"} ${className}`}>
      <HeartIcon className={iconClassName} filled={favorite} />
    </button>
  );
}
