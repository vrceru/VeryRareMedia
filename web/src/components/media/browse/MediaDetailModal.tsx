"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cardGradientFor, heroBackdropFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import { useJellyfinPlayer } from "@/lib/hooks/useJellyfinPlayer";
import { useMediaModal } from "@/components/media/browse/MediaModalContext";
import type { MediaItem, MediaSeason } from "@/lib/jellyfin/mappers";

function CornerBracket({ className }: { className: string }) {
  return <span className={`absolute h-6 w-6 border-[#D4AF37]/60 ${className}`} />;
}

// The artwork lives in its own component so that keying it by item id remounts
// it — and so discards the hook's fallback progress — whenever the modal swaps
// to a different item. Sharing one long-lived hook would leave a failed lookup
// stuck on the placeholder for every item opened afterwards.
function ModalBackdrop({ itemId }: { itemId: string }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([
    `/api/jellyfin/image/${itemId}?type=Backdrop`,
    `/api/jellyfin/image/${itemId}?type=Primary`,
  ]);

  if (exhausted) {
    return (
      <div style={{ backgroundImage: heroBackdropFor(itemId) }} className="h-full w-full" />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={attachRef}
      src={src}
      alt=""
      onError={onError}
      className="h-full w-full object-cover"
    />
  );
}

function ModalPoster({ itemId, title }: { itemId: string; title: string }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${itemId}`]);

  if (exhausted) {
    return (
      <div className="flex h-full items-center justify-center text-3xl font-semibold tracking-tight text-white/10">
        {initialsFor(title)}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={attachRef}
      src={src}
      alt=""
      onError={onError}
      className="h-full w-full object-cover"
    />
  );
}

function EpisodeThumb({ episodeId }: { episodeId: string }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([
    `/api/jellyfin/image/${episodeId}?type=Primary`,
    `/api/jellyfin/image/${episodeId}?type=Thumb`,
  ]);

  const frame = `h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br ${cardGradientFor(episodeId)}`;

  if (exhausted) {
    return <div className={frame} />;
  }

  return (
    <div className={frame}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={attachRef}
        src={src}
        alt=""
        onError={onError}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

// Kept as its own component (rather than calling useJellyfinPlayer directly in
// the modal) so the hook is only ever mounted once a real trailer id exists —
// the parent conditionally renders this, instead of conditionally calling a hook.
function TrailerPlayer({ trailerId }: { trailerId: string }) {
  const { videoRef, status, errorMessage } = useJellyfinPlayer(trailerId);

  return (
    <div className="relative aspect-video w-full bg-black">
      <video ref={videoRef} controls autoPlay playsInline className="h-full w-full" />

      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm text-white/60">
          Loading trailer…
        </div>
      )}

      {status === "error" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 px-6 text-center text-sm text-white/60">
          {errorMessage}
        </div>
      )}
    </div>
  );
}

export default function MediaDetailModal() {
  const { activeItem, close } = useMediaModal();
  const titleId = useId();
  const episodesHeading = useRef<HTMLHeadingElement>(null);
  const reduceMotion = useReducedMotion();
  const pathname = usePathname();
  const router = useRouter();
  const [creatingParty, setCreatingParty] = useState(false);
  const [partyError, setPartyError] = useState<string | null>(null);
  const [detail, setDetail] = useState<MediaItem | null>(null);
  const [seasons, setSeasons] = useState<MediaSeason[]>([]);
  const [loadingSeasons, setLoadingSeasons] = useState(false);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [audioTrack, setAudioTrack] = useState<"Sub" | "Dub">("Sub");
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [trailerId, setTrailerId] = useState<string | null>(null);
  const [trailerChecked, setTrailerChecked] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [togglingFavorite, setTogglingFavorite] = useState(false);
  const [defaultEpisodeId, setDefaultEpisodeId] = useState<string | null>(null);

  const syncedItemKey = activeItem?.id ?? null;
  const [syncedItemId, setSyncedItemId] = useState<string | null>(syncedItemKey);
  if (syncedItemKey !== syncedItemId) {
    setSyncedItemId(syncedItemKey);
    setDetail(null);
    setSeasons([]);
    setSelectedSeason(1);
    setAudioTrack("Sub");
    setTrailerOpen(false);
    setTrailerId(null);
    setTrailerChecked(false);
    setFavorite(activeItem?.isFavorite ?? false);
    setLoadingSeasons(activeItem?.type === "Series");
    setDefaultEpisodeId(null);
  }

  useEffect(() => {
    if (!activeItem) return;

    let cancelled = false;

    fetch(`/api/jellyfin/items/${activeItem.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { item: MediaItem; seasons?: MediaSeason[]; defaultEpisodeId?: string } | null) => {
        if (cancelled || !data) return;
        setDetail(data.item);
        setSeasons(data.seasons ?? []);
        setFavorite(data.item.isFavorite);
        setDefaultEpisodeId(data.defaultEpisodeId ?? null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingSeasons(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeItem]);

  async function handleStartSession() {
    if (!playTargetId || creatingParty) return;

    setCreatingParty(true);
    setPartyError(null);
    try {
      const response = await fetch("/api/watch-party", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: playTargetId }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Could not start the video session");
      }

      const { roomCode } = (await response.json()) as { roomCode: string };

      // Best-effort only: the Clipboard API is unavailable outside secure
      // contexts (e.g. plain http:// on a LAN IP, not just localhost/https),
      // where navigator.clipboard is undefined and would otherwise throw
      // here and abort the redirect below over a copy that's just a nicety.
      if (navigator.clipboard?.writeText) {
        const shareUrl = `${window.location.origin}/watch/${playTargetId}?party=${roomCode}`;
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
      }

      close();
      router.push(`/watch/${playTargetId}?party=${roomCode}&from=${encodeURIComponent(pathname)}`);
    } catch (error) {
      setPartyError(error instanceof Error ? error.message : "Could not start the video session");
      setCreatingParty(false);
    }
  }

  async function handleToggleWatchlist() {
    if (!item || togglingFavorite) return;

    const next = !favorite;
    setFavorite(next);
    setTogglingFavorite(true);

    try {
      const response = await fetch(`/api/jellyfin/favorites/${item.id}`, {
        method: next ? "POST" : "DELETE",
      });
      if (!response.ok) throw new Error("Failed to update watchlist");
    } catch {
      setFavorite(!next);
    } finally {
      setTogglingFavorite(false);
    }
  }

  useEffect(() => {
    if (!activeItem) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (trailerOpen) {
          setTrailerOpen(false);
        } else {
          close();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activeItem, close, trailerOpen]);

  const item = detail ?? activeItem;
  // A Series has no media file of its own — Jellyfin can't negotiate playback
  // for one directly. Playback and Sessions always need a real episode id.
  const playTargetId = item?.type === "Series" ? defaultEpisodeId : item?.id;
  const playTargetPending = item?.type === "Series" && !defaultEpisodeId;
  const hasTrailer = item?.type === "Movie" || item?.type === "Series";
  const isAnime = item?.genres.includes("Anime") ?? false;
  const activeSeasonData = seasons.find((season) => season.number === selectedSeason) ?? seasons[0];

  const trailerLoading = trailerOpen && !trailerChecked;

  useEffect(() => {
    if (!trailerOpen || !item || trailerChecked) return;

    let cancelled = false;

    fetch(`/api/jellyfin/items/${item.id}/trailer`)
      .then((res) => (res.ok ? res.json() : { trailerId: null }))
      .then((data: { trailerId: string | null }) => {
        if (cancelled) return;
        setTrailerId(data.trailerId);
        setTrailerChecked(true);
      })
      .catch(() => {
        if (!cancelled) setTrailerChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, [trailerOpen, item, trailerChecked]);

  return (
    <>
    <AnimatePresence>
      {activeItem && item && (
        <motion.div
          data-media-overlay
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={close}
          className="
            fixed
            inset-0
            z-[60]
            flex
            items-center
            justify-center
            bg-black/85
            p-4
            backdrop-blur-md
            sm:p-8
            hud:p-0
          "
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.97, y: reduceMotion ? 0 : 12 }}
            transition={{ duration: reduceMotion ? 0 : 0.25, ease: "easeOut" }}
            onClick={(event) => event.stopPropagation()}
            className="
              relative
              flex
              max-h-[90vh]
              w-full
              max-w-5xl
              flex-col
              overflow-hidden
              rounded-2xl
              border
              border-white/10
              bg-black/95
              shadow-[0_20px_80px_rgba(0,0,0,0.6)]
              backdrop-blur-2xl
              hud:h-dvh hud:max-h-none hud:max-w-none hud:rounded-none hud:border-0 hud:bg-black
            "
          >
            <button
              onClick={close}
              aria-label="Close"
              title="Close"
              className="
                absolute
                right-4
                top-4
                z-20
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-full
                border
                border-white/10
                bg-black/50
                text-white/70
                backdrop-blur-md
                transition
                hover:border-white/30
                hover:text-white
                hud:right-auto hud:left-[max(1rem,env(safe-area-inset-left))] hud:top-[max(0.5rem,env(safe-area-inset-top))] hud:h-11 hud:w-11
              "
            >
              <span aria-hidden="true" className="hud:hidden">✕</span>
              <svg viewBox="0 0 24 24" className="hidden size-5 hud:block" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain hud:pb-[env(safe-area-inset-bottom)]">
              <div className="relative h-48 w-full sm:h-64 hud:h-[clamp(15rem,57svh,32rem)]">
                <ModalBackdrop key={item.id} itemId={item.id} />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-black/10 hud:bg-[linear-gradient(to_top,#000_0%,rgba(0,0,0,.65)_27%,transparent_66%,rgba(0,0,0,.3)_100%)]" />
              </div>

              <div className="flex flex-col gap-6 px-6 pb-8 sm:flex-row sm:px-8 hud:relative hud:-mt-18 hud:px-[max(1.25rem,env(safe-area-inset-left),env(safe-area-inset-right))]">
                <div
                  className={`
                    relative
                    -mt-20
                    h-52
                    w-36
                    shrink-0
                    overflow-hidden
                    rounded-xl
                    border
                    border-white/10
                    bg-gradient-to-br
                    shadow-[0_10px_40px_rgba(0,0,0,0.5)]
                    sm:-mt-28
                    sm:h-64
                    sm:w-44
                    hud:hidden
                    ${cardGradientFor(item.id)}
                  `}
                >
                  <CornerBracket className="left-3 top-3 border-l-2 border-t-2" />
                  <CornerBracket className="right-3 top-3 border-r-2 border-t-2" />
                  <CornerBracket className="bottom-3 left-3 border-b-2 border-l-2" />
                  <CornerBracket className="bottom-3 right-3 border-b-2 border-r-2" />

                  <ModalPoster key={item.id} itemId={item.id} title={item.title} />
                </div>

                <div className="min-w-0 flex-1 pt-2 sm:pt-4 hud:pt-0">
                  <span
                    className="
                      mb-3
                      inline-block
                      w-fit
                      rounded-full
                      border
                      border-[#D4AF37]/40
                      bg-[#D4AF37]/10
                      px-3
                      py-1
                      text-xs
                      font-medium
                      uppercase
                      tracking-wide
                      text-[#D4AF37]
                    "
                  >
                    {item.type}
                  </span>

                  <h2 id={titleId} className="text-3xl font-semibold tracking-tight text-white sm:text-4xl hud:text-balance hud:text-[clamp(1.85rem,7.5vw,3.25rem)] hud:leading-tight">
                    {item.title}
                  </h2>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-white/60">
                    {item.criticRating !== undefined && (
                      <span
                        className={`
                          flex
                          items-center
                          gap-1.5
                          rounded-full
                          border
                          border-white/10
                          bg-white/5
                          px-2.5
                          py-1
                          ${item.criticRating >= 60 ? "text-green-400" : "text-red-400"}
                        `}
                        title="Rotten Tomatoes critic score"
                      >
                        <span className="text-[10px] uppercase tracking-wider opacity-70">RT</span>
                        {item.criticRating}%
                      </span>
                    )}

                    {item.rating !== undefined && (
                      <span
                        className={`
                          flex
                          items-center
                          gap-1
                          rounded-full
                          border
                          border-white/10
                          bg-white/5
                          px-2.5
                          py-1
                          ${item.rating >= 60 ? "text-green-400" : "text-red-400"}
                        `}
                      >
                        {item.rating}%
                      </span>
                    )}

                    {item.runtime && (
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                        {item.runtime}
                      </span>
                    )}

                    {item.year && (
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                        {item.year}
                      </span>
                    )}

                    {seasons.length > 0 && (
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                        {seasons.length} {seasons.length === 1 ? "Season" : "Seasons"}
                      </span>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-3 hud:grid hud:grid-cols-2 hud:gap-2.5 hud:[&_a]:min-h-11 hud:[&_a]:justify-center hud:[&_a]:px-3 hud:[&_button]:min-h-11 hud:[&_button]:justify-center hud:[&_button]:px-3">
                    <Link
                      href={`/watch/${playTargetId ?? item.id}?from=${encodeURIComponent(pathname)}`}
                      onClick={(event) => {
                        if (playTargetPending) {
                          event.preventDefault();
                          return;
                        }
                        close();
                      }}
                      aria-disabled={playTargetPending}
                      className={`
                        flex
                        items-center
                        gap-2
                        rounded-full
                        bg-white
                        px-8
                        py-3
                        text-sm
                        font-semibold
                        text-black
                        transition
                        hover:scale-105
                        ${playTargetPending ? "cursor-not-allowed opacity-60 hover:scale-100" : ""}
                      `}
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      {playTargetPending ? "Loading…" : "Play"}
                    </Link>

                    <button
                      onClick={handleStartSession}
                      disabled={creatingParty || playTargetPending}
                      className="
                        flex
                        items-center
                        gap-2
                        rounded-full
                        border
                        border-[#D4AF37]/50
                        bg-[#D4AF37]/10
                        px-8
                        py-3
                        text-sm
                        font-semibold
                        text-[#D4AF37]
                        backdrop-blur-md
                        transition
                        hover:bg-[#D4AF37]/20
                        disabled:cursor-not-allowed
                        disabled:opacity-60
                      "
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                        <path d="M17 20h5v-2a4 4 0 0 0-3-3.87M9 20H4v-2a4 4 0 0 1 3-3.87m6-8.13a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm-6 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {creatingParty ? "Starting…" : "Start session"}
                    </button>
                    {seasons.length > 0 && (
                      <button
                        type="button"
                        className="hidden rounded-full border border-white/30 bg-white/5 text-sm font-semibold text-white hud:block"
                        onClick={() => {
                          episodesHeading.current?.focus({ preventScroll: true });
                          episodesHeading.current?.scrollIntoView({ block: "start", behavior: reduceMotion ? "instant" : "smooth" });
                        }}
                      >
                        Episodes
                      </button>
                    )}

                    {hasTrailer && (
                      <button
                        onClick={() => setTrailerOpen(true)}
                        className="
                          rounded-full
                          border
                          border-white/30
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
                        Trailer
                      </button>
                    )}

                    <button
                      onClick={handleToggleWatchlist}
                      disabled={togglingFavorite}
                      aria-pressed={favorite}
                      className={`
                        rounded-full
                        border
                        px-8
                        py-3
                        text-sm
                        font-semibold
                        backdrop-blur-md
                        transition
                        disabled:cursor-not-allowed
                        disabled:opacity-60
                        ${
                          favorite
                            ? "border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37]"
                            : "border-white/30 bg-white/5 text-white hover:bg-white/10"
                        }
                      `}
                    >
                      {favorite ? "✓ In Watchlist" : "+ Watchlist"}
                    </button>
                  </div>

                  {partyError && <p className="mt-3 text-xs text-red-400">{partyError}</p>}

                  {item.overview && (
                    <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/70">
                      {item.overview}
                    </p>
                  )}

                  {item.cast.length > 0 && (
                    <div className="mt-6">
                      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-white/40">
                        Cast
                      </h3>

                      <div className="flex flex-wrap gap-4">
                        {item.cast.map((name) => (
                          <div
                            key={name}
                            className="flex w-20 flex-col items-center gap-2 text-center"
                          >
                            <div
                              className="
                                flex
                                h-14
                                w-14
                                items-center
                                justify-center
                                rounded-full
                                border
                                border-[#D4AF37]/30
                                bg-gradient-to-br
                                from-white/10
                                to-black
                                text-sm
                                font-semibold
                                text-white/80
                              "
                            >
                              {initialsFor(name)}
                            </div>

                            <span className="text-xs text-white/60">{name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="mt-6 space-y-2 border-t border-white/10 pt-5 text-sm">
                    {item.studio && (
                      <p className="text-white/50">
                        <span className="text-white/30">Studio: </span>
                        <span className="text-white/70">{item.studio}</span>
                      </p>
                    )}

                    {item.genres.length > 0 && (
                      <p className="text-white/50">
                        <span className="text-white/30">Genres: </span>
                        <span className="text-white/70">{item.genres.join(", ")}</span>
                      </p>
                    )}

                    {item.tags.length > 0 && (
                      <p className="text-white/50">
                        <span className="text-white/30">Tags: </span>
                        <span className="text-white/70">{item.tags.join(", ")}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {loadingSeasons && (
                <div className="border-t border-white/10 px-6 py-8 text-center text-sm text-white/40 sm:px-8">
                  Loading episodes…
                </div>
              )}

              {!loadingSeasons && seasons.length > 0 && (
                <div className="border-t border-white/10 px-6 py-6 sm:px-8 hud:px-[max(1.25rem,env(safe-area-inset-left),env(safe-area-inset-right))]">
                  <h3 ref={episodesHeading} tabIndex={-1} className="sr-only hud:not-sr-only hud:mb-4 hud:scroll-mt-[calc(4rem+env(safe-area-inset-top))] hud:text-xl hud:font-semibold">
                    Episodes
                  </h3>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap gap-2">
                      {seasons.map((season) => (
                        <button
                          key={season.number}
                          onClick={() => setSelectedSeason(season.number)}
                          aria-pressed={selectedSeason === season.number}
                          className={`
                            rounded-full
                            border
                            px-4
                            py-2
                            text-sm
                            font-medium
                            transition
                            ${
                              selectedSeason === season.number
                                ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]"
                                : "border-white/10 bg-white/5 text-white/60 hover:text-white"
                            }
                          `}
                        >
                          Season {season.number}
                        </button>
                      ))}
                    </div>

                    {isAnime && (
                      <div className="flex rounded-full border border-white/10 bg-white/5 p-1">
                        {(["Sub", "Dub"] as const).map((track) => (
                          <button
                            key={track}
                            onClick={() => setAudioTrack(track)}
                            className={`
                              rounded-full
                              px-4
                              py-1.5
                              text-xs
                              font-semibold
                              transition
                              ${
                                audioTrack === track
                                  ? "bg-[#D4AF37] text-black"
                                  : "text-white/60 hover:text-white"
                              }
                            `}
                          >
                            {track}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    {activeSeasonData?.episodes.map((episode) => (
                      <Link
                        key={episode.id}
                        href={`/watch/${episode.id}?from=${encodeURIComponent(pathname)}`}
                        onClick={close}
                        className="
                          flex
                          gap-4
                          rounded-xl
                          border
                          border-white/10
                          bg-white/5
                          p-3
                          transition
                          hover:border-[#D4AF37]/30
                        "
                      >
                        <EpisodeThumb episodeId={episode.id} />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-medium text-white">
                              {episode.number}. {episode.title}
                            </p>
                            {episode.runtime && (
                              <span className="shrink-0 text-xs text-white/40">
                                {episode.runtime}
                              </span>
                            )}
                          </div>

                          {episode.overview && (
                            <p className="mt-1 text-xs leading-relaxed text-white/50">
                              {episode.overview}
                            </p>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

    <AnimatePresence>
      {trailerOpen && item && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setTrailerOpen(false)}
          className="
            fixed
            inset-0
            z-[70]
            flex
            items-center
            justify-center
            bg-black/90
            p-6
            backdrop-blur-md
          "
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(event) => event.stopPropagation()}
            className="
              relative
              w-full
              max-w-3xl
              overflow-hidden
              rounded-2xl
              border
              border-white/10
              bg-black
              shadow-[0_20px_80px_rgba(0,0,0,0.6)]
            "
          >
            <button
              onClick={() => setTrailerOpen(false)}
              aria-label="Close trailer"
              title="Close trailer"
              className="
                absolute
                right-4
                top-4
                z-10
                flex
                h-9
                w-9
                items-center
                justify-center
                rounded-full
                border
                border-white/10
                bg-black/50
                text-white/70
                backdrop-blur-md
                transition
                hover:border-white/30
                hover:text-white
              "
            >
              ✕
            </button>

            {trailerId ? (
              <TrailerPlayer trailerId={trailerId} />
            ) : (
              <div
                className={`
                  relative
                  flex
                  aspect-video
                  w-full
                  items-center
                  justify-center
                  bg-gradient-to-br
                  ${cardGradientFor(item.id)}
                `}
              >
                <div
                  className="
                    flex
                    h-20
                    w-20
                    items-center
                    justify-center
                    rounded-full
                    border
                    border-white/20
                    bg-white/10
                    backdrop-blur-md
                  "
                >
                  <span className="ml-1 text-3xl text-white">▶</span>
                </div>

                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-6">
                  <p className="text-lg font-semibold text-white">
                    {item.title} — {trailerLoading ? "Checking for a trailer…" : "No trailer available"}
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}
