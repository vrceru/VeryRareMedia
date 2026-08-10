"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import SearchIcon from "@/components/ui/SearchIcon";
import ChannelLogo from "@/components/media/browse/ChannelLogo";
import { heroBackdropFor } from "@/lib/backdrop";
import type { LiveChannel } from "@/lib/jellyfin/liveTvMappers";

export default function TvGuide({
  channels,
  errorMessage,
}: {
  channels: LiveChannel[];
  errorMessage: string | null;
}) {
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return channels;
    return channels.filter((channel) => channel.name.toLowerCase().includes(normalized));
  }, [channels, query]);

  const selectedChannel = filtered.find((channel) => channel.id === selectedId) ?? filtered[0];

  if (errorMessage) {
    return (
      <>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Live Now</h1>
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorMessage}
        </div>
      </>
    );
  }

  if (channels.length === 0) {
    return (
      <>
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">Live Now</h1>
        <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/50">
          No live channels are set up on this server yet.
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Live Now</h1>

      {selectedChannel && (
        <div
          style={{ backgroundImage: heroBackdropFor(selectedChannel.id) }}
          className="relative mb-8 h-[340px] w-full overflow-hidden rounded-2xl border border-white/10"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />

          <div className="relative flex h-full flex-col items-center justify-center px-6 text-center">
            <div
              className="
                mb-4
                flex
                items-center
                gap-1.5
                rounded-full
                border
                border-white/10
                bg-black/30
                px-3
                py-1
                backdrop-blur-md
              "
            >
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
              <span className="text-xs font-semibold uppercase tracking-wide text-red-500">
                Live
              </span>
            </div>

            <ChannelLogo
              channel={selectedChannel}
              className="mb-3 h-16 w-40 rounded-lg border border-white/10 bg-black/30 backdrop-blur-md"
            />

            <h2 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
              {selectedChannel.name}
            </h2>

            {selectedChannel.note && (
              <p className="mt-2 text-sm text-white/50">{selectedChannel.note}</p>
            )}

            <Link
              href={`/watch/${selectedChannel.id}?from=/home/live`}
              className="
                mt-5
                flex
                items-center
                gap-2
                rounded-full
                bg-white
                px-6
                py-2.5
                text-sm
                font-semibold
                text-black
                transition
                hover:scale-105
              "
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
              Watch
            </Link>
          </div>
        </div>
      )}

      <div
        className="
          mb-6
          flex
          items-center
          gap-3
          rounded-full
          border
          border-white/10
          bg-black/20
          px-5
          py-3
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
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search channels..."
          className="
            w-full
            bg-transparent
            text-sm
            text-white
            placeholder:text-white/50
            focus:outline-none
          "
        />

        <span className="shrink-0 text-xs text-white/40">
          {filtered.length} {filtered.length === 1 ? "channel" : "channels"}
        </span>
      </div>

      <div className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
        {filtered.length === 0 ? (
          <div className="flex min-h-[200px] items-center justify-center text-white/40">
            No channels match your search.
          </div>
        ) : (
          filtered.map((channel) => {
            const isSelected = channel.id === selectedChannel?.id;

            return (
              <button
                key={channel.id}
                onClick={() => setSelectedId(channel.id)}
                className={`
                  flex
                  w-full
                  items-center
                  gap-4
                  px-5
                  py-4
                  text-left
                  transition
                  ${isSelected ? "bg-[#D4AF37]/10" : "hover:bg-white/5"}
                `}
              >
                <ChannelLogo
                  channel={channel}
                  className={`
                    h-10
                    w-16
                    shrink-0
                    rounded-lg
                    border
                    ${
                      isSelected
                        ? "border-[#D4AF37]/50 bg-[#D4AF37]/10"
                        : "border-white/10 bg-black/30"
                    }
                  `}
                />

                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-sm font-medium ${
                      isSelected ? "text-[#D4AF37]" : "text-white"
                    }`}
                  >
                    {channel.name}
                  </p>
                  {channel.note && (
                    <p className="truncate text-xs text-white/40">{channel.note}</p>
                  )}
                </div>

                <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-red-500" />
              </button>
            );
          })
        )}
      </div>
    </>
  );
}
