"use client";

import Link from "next/link";
import { QueueIcon } from "@/components/music/icons";
import { HOTTEST_PLAYLIST_NAME, type useHottestPlaylist } from "@/lib/hooks/useHottestPlaylist";

const actionClass = "inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-[#F3C969]/30 bg-[#F3C969]/12 px-4 text-center text-sm font-semibold text-[#F3C969] hover:bg-[#F3C969]/20 focus-visible:outline-2 focus-visible:outline-[#F3C969] disabled:opacity-50";

export default function HottestPlaylist({ playlist, creating, failed, status, create }: ReturnType<typeof useHottestPlaylist>) {
  return (
    <section aria-label={HOTTEST_PLAYLIST_NAME}
      className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#F3C969]/20 bg-linear-to-br from-[#48221d] via-[#201413] to-black p-4">
      <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-black/30 text-[#F3C969]">
        <QueueIcon className="size-5" />
      </div>
      <div className="min-w-40 flex-1">
        <h2 className="text-lg font-semibold text-white">{HOTTEST_PLAYLIST_NAME}</h2>
        {failed && <p role="status" className="text-sm text-red-200">The playlist couldn’t be created. Try again.</p>}
        {status === "error" && !playlist && <p role="status" className="text-sm text-white/65">The playlist couldn’t load.</p>}
        {playlist?.trackCount !== undefined && <p className="text-sm text-white/65">{playlist.trackCount} {playlist.trackCount === 1 ? "track" : "tracks"}</p>}
      </div>
      {playlist ? (
        <Link className={actionClass} href={`/home/music/playlist/${encodeURIComponent(playlist.id)}`}>Open playlist</Link>
      ) : status === "ready" && (
        <button type="button" className={actionClass} disabled={creating} onClick={() => void create()}>
          {creating ? "Creating…" : "Create playlist"}
        </button>
      )}
    </section>
  );
}
