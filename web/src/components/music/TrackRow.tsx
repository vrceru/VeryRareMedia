"use client";

import { useMusicPlayer, type PlayerTrack } from "@/components/music/MusicPlayerContext";
import { useTrackFavorite } from "@/components/music/useTrackFavorite";
import { EqualizerIcon, HeartIcon } from "@/components/music/icons";

interface TrackRowProps {
  track: PlayerTrack;
  index: number;
  queue?: PlayerTrack[];
  showArtist?: boolean;
  showAlbum?: boolean;
  mobileAlbumLayout?: boolean;
}

export default function TrackRow({ track, index, queue, showArtist, showAlbum, mobileAlbumLayout }: TrackRowProps) {
  const { isCurrentQueueTrack, isPlaying, playTrack, togglePlayPause } = useMusicPlayer();
  const { favorite: liked, toggle: toggleLiked } = useTrackFavorite(track.id, track.isFavorite);
  const isActive = isCurrentQueueTrack(track, queue, index - 1);

  function handleClick() {
    if (isActive) {
      togglePlayPause();
    } else {
      playTrack(track, queue, index - 1);
    }
  }

  return (
    <div
      className={`
        group
        flex
        w-full
        items-center
        gap-4
        rounded-lg
        px-3
        py-2.5
        transition
        ${mobileAlbumLayout ? "max-sm:min-h-14 max-sm:gap-2 max-sm:px-2 max-sm:py-1" : ""}
        ${isActive ? "bg-[#D4AF37]/10" : "hover:bg-white/5"}
      `}
    >
      <button
        type="button"
        onClick={handleClick}
        className={`flex min-w-0 flex-1 items-center gap-4 text-left ${mobileAlbumLayout ? "max-sm:min-h-11 max-sm:gap-2" : ""}`}
      >
        <span className={`flex w-6 shrink-0 items-center text-sm ${mobileAlbumLayout ? "max-sm:w-5" : ""} ${isActive ? "text-[#D4AF37]" : "text-white/40"}`}>
          {isActive && isPlaying ? <EqualizerIcon className="h-3.5 w-3.5" /> : index}
        </span>

        <div className="min-w-0 flex-1">
          <p className={`truncate text-sm font-medium ${mobileAlbumLayout ? "max-sm:line-clamp-2 max-sm:wrap-break-word max-sm:whitespace-normal" : ""} ${isActive ? "text-[#D4AF37]" : "text-white"}`}>
            {track.title}
          </p>

          {(showArtist || showAlbum) && (
            <p className="truncate text-xs text-white/40">
              {showArtist && track.artistName}
              {showArtist && track.artistName && showAlbum && track.albumTitle && " · "}
              {showAlbum && track.albumTitle}
            </p>
          )}
        </div>
      </button>

      <button
        type="button"
        onClick={toggleLiked}
        aria-label={liked ? "Unlike" : "Like"}
        title={liked ? "Unlike" : "Like"}
        aria-pressed={liked}
        className={`
          shrink-0
          transition
          ${mobileAlbumLayout ? "max-sm:grid max-sm:size-11 max-sm:place-items-center max-sm:opacity-100" : ""}
          ${liked ? "text-[#D4AF37]" : "text-white/30 opacity-0 group-hover:opacity-100 hover:text-white"}
        `}
      >
        <HeartIcon className="h-4 w-4" filled={liked} />
      </button>

      <span className="w-10 shrink-0 text-right text-xs text-white/40">{track.duration}</span>
    </div>
  );
}
