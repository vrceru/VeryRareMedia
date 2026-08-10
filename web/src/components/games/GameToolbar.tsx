"use client";

import SearchIcon from "@/components/ui/SearchIcon";
import type { GameSortOption } from "@/lib/games";

interface GameToolbarProps {
  query: string;
  onQueryChange: (value: string) => void;
  sort: GameSortOption;
  onSortChange: (value: GameSortOption) => void;
}

const SORT_LABELS: Record<GameSortOption, string> = {
  "title-asc": "Title A–Z",
  "title-desc": "Title Z–A",
  newest: "Newest",
  oldest: "Oldest",
};

const selectClass = `
  rounded-full
  border
  border-white/10
  bg-black/20
  px-4
  py-3
  text-sm
  text-white/70
  backdrop-blur-xl
  transition
  hover:border-white/20
  focus:outline-none
`;

export default function GameToolbar({ query, onQueryChange, sort, onSortChange }: GameToolbarProps) {
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3">
      <div
        className="
          flex
          min-w-[220px]
          flex-1
          items-center
          gap-3
          rounded-full
          border
          border-white/10
          bg-black/20
          px-5
          py-3
          text-white/50
          backdrop-blur-xl
          transition
          focus-within:border-[#D4AF37]/40
          hover:border-white/20
        "
      >
        <SearchIcon className="h-4 w-4 shrink-0 text-white/40" />

        <input
          type="text"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search games..."
          className="w-full bg-transparent text-sm text-white placeholder:text-white/50 focus:outline-none"
        />
      </div>

      <select
        value={sort}
        onChange={(event) => onSortChange(event.target.value as GameSortOption)}
        className={selectClass}
      >
        {Object.entries(SORT_LABELS).map(([value, label]) => (
          <option key={value} value={value} className="bg-black text-white">
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}
