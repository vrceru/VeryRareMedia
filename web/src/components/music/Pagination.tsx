"use client";

interface PaginationProps {
  visibleCount: number;
  total: number;
  onLoadMore: () => void;
}

export default function Pagination({ visibleCount, total, onLoadMore }: PaginationProps) {
  if (visibleCount >= total) {
    return null;
  }

  return (
    <div className="mt-8 flex justify-center">
      <button
        onClick={onLoadMore}
        className="
          rounded-full
          border
          border-white/20
          bg-white/5
          px-8
          py-3
          text-sm
          font-semibold
          text-white
          backdrop-blur-md
          transition
          hover:bg-white/10
        "
      >
        Load More ({total - visibleCount} remaining)
      </button>
    </div>
  );
}
