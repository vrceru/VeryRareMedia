"use client";

import { useWishlistToggle } from "@/components/games/useWishlistToggle";
import { HeartIcon } from "@/components/games/icons";

// Renders regardless of whether IGDB has a match for this game — wishlist
// status is this app's own data, not IGDB's.
export default function WishlistButton({
  gameId,
  initialWishlisted,
}: {
  gameId: string;
  initialWishlisted: boolean;
}) {
  const { wishlisted, toggle } = useWishlistToggle(gameId, initialWishlisted);

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={wishlisted}
      className={`
        flex
        items-center
        gap-2
        rounded-full
        border
        px-6
        py-3
        text-sm
        font-semibold
        backdrop-blur-md
        transition
        ${
          wishlisted
            ? "border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37]"
            : "border-white/25 bg-black/30 text-white hover:border-[#D4AF37]/50"
        }
      `}
    >
      <HeartIcon className="h-4 w-4" filled={wishlisted} />
      {wishlisted ? "Wishlisted" : "Wishlist"}
    </button>
  );
}
