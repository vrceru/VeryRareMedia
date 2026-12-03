"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { heroBackdropFor, initialsFor } from "@/lib/backdrop";
import type { MediaItem } from "@/lib/jellyfin/mappers";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import { useMediaModal } from "@/components/media/browse/MediaModalContext";

export interface HeroSlide {
  item: MediaItem;
  libraryName: string;
}

const ROTATE_INTERVAL_MS = 9000;

// Rotten Tomatoes calls anything at or above 60% "fresh". Matching that split
// keeps the colour meaningful rather than decorative.
const FRESH_THRESHOLD = 60;

function CriticScore({ score }: { score: number }) {
  const fresh = score >= FRESH_THRESHOLD;

  return (
    <span
      className={`
        flex
        items-center
        gap-1.5
        rounded-full
        border
        px-2.5
        py-1
        text-xs
        font-semibold
        ${fresh ? "border-green-400/40 bg-green-400/10 text-green-300" : "border-red-500/40 bg-red-500/10 text-red-300"}
      `}
      title={`Rotten Tomatoes critic score: ${score}%`}
    >
      <span className="text-[10px] uppercase tracking-wider opacity-70">RT</span>
      {score}%
    </span>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/70">
      {children}
    </span>
  );
}

// Jellyfin only fills these in for libraries it managed to match against a
// metadata provider, so every one of them is conditional by design.
function MetadataStrip({ item }: { item: MediaItem }) {
  const isSeries = item.type === "Series";

  const seasonLabel =
    isSeries && item.seasonCount
      ? `${item.seasonCount} ${item.seasonCount === 1 ? "Season" : "Seasons"}`
      : undefined;

  const episodeLabel =
    isSeries && item.episodeCount
      ? `${item.episodeCount} ${item.episodeCount === 1 ? "Episode" : "Episodes"}`
      : undefined;

  const pills = [item.year, item.officialRating, seasonLabel, episodeLabel, item.runtime].filter(
    (value): value is string | number => Boolean(value)
  );

  if (item.criticRating === undefined && pills.length === 0) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {item.criticRating !== undefined && <CriticScore score={item.criticRating} />}
      {pills.map((pill) => (
        <Pill key={pill}>{pill}</Pill>
      ))}
    </div>
  );
}

function HeroArtwork({ item }: { item: MediaItem }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([
    `/api/jellyfin/image/${item.id}?type=Backdrop`,
    `/api/jellyfin/image/${item.id}?type=Primary`,
  ]);

  if (exhausted) {
    return (
      <div className="absolute inset-0" style={{ backgroundImage: heroBackdropFor(item.id) }}>
        <span className="absolute right-10 top-10 text-8xl font-semibold tracking-tighter text-white/10 sm:right-20 sm:top-20 sm:text-9xl">
          {initialsFor(item.title)}
        </span>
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
      className="absolute inset-0 h-full w-full object-cover object-center"
    />
  );
}

export default function FeaturedMediaHero({ slides }: { slides: HeroSlide[] }) {
  const router = useRouter();
  const { openItem } = useMediaModal();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [focusWithin, setFocusWithin] = useState(false);
  const reduceMotion = useReducedMotion();

  const count = slides.length;

  const goTo = useCallback((next: number) => setIndex(next), []);
  const goPrev = useCallback(() => setIndex((current) => (current - 1 + count) % count), [count]);
  const goNext = useCallback(() => setIndex((current) => (current + 1) % count), [count]);

  useEffect(() => {
    if (count < 2 || paused || focusWithin || reduceMotion) return;

    const timer = setInterval(() => setIndex((current) => (current + 1) % count), ROTATE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [count, paused, focusWithin, reduceMotion]);

  if (count === 0) return null;

  const { item, libraryName } = slides[index % count];

  return (
    <section
      aria-label="Featured media"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setFocusWithin(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocusWithin(false);
      }}
      className="relative -mx-4 mb-8 isolate overflow-hidden bg-black sm:-mx-10 sm:mb-12"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={item.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.6 }}
          className="absolute inset-0"
        >
          {/* Keyed by item so the artwork hook's fallback progress resets per slide. */}
          <HeroArtwork item={item} />
        </motion.div>
      </AnimatePresence>

      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_top,#000_0%,rgba(0,0,0,.82)_23%,transparent_72%,rgba(0,0,0,.3)_100%)]" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/30 to-transparent hud:opacity-25" />

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="
              absolute
              left-4
              top-6
              z-10
              flex
              size-11
              items-center
              justify-center
              rounded-full
              border
              border-white/20
              bg-black/40
              text-white
              backdrop-blur-md
              transition
              hover:border-[#D4AF37]/50
              hover:bg-black/60
              sm:left-6
              sm:top-10
            "
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="
              absolute
              right-4
              top-6
              z-10
              flex
              size-11
              items-center
              justify-center
              rounded-full
              border
              border-white/20
              bg-black/40
              text-white
              backdrop-blur-md
              transition
              hover:border-[#D4AF37]/50
              hover:bg-black/60
              sm:right-6
              sm:top-10
            "
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </>
      )}

      <div className="relative flex min-h-[min(72svh,44rem)] max-w-3xl flex-col justify-end px-4 pt-36 pb-16 sm:px-12 sm:pt-40 sm:pb-20 hud:min-h-[clamp(24rem,68svh,39rem)] hud:px-[max(1rem,env(safe-area-inset-left),env(safe-area-inset-right))]">
        <h1 className="max-w-2xl text-balance text-[clamp(2rem,6vw,4.75rem)] leading-[1.04] font-semibold tracking-tight text-white drop-shadow-lg">
          {item.title}
        </h1>

        <MetadataStrip item={item} />

        {item.overview && (
          <p className="mt-4 line-clamp-2 max-w-xl text-sm leading-relaxed text-white/80 sm:line-clamp-3 sm:text-base">
            {item.overview}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => router.push(`/watch/${item.id}?from=/home`)}
            className="
              flex
              items-center
              gap-2
              rounded-full
              bg-white
              px-4 sm:px-7
              py-3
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
            Play
          </button>

          <button
            type="button"
            onClick={() => openItem(item)}
            className="
              rounded-full
              border
              border-white/25
              bg-black/30
              px-4 sm:px-7
              py-3
              text-sm
              font-semibold
              text-white
              backdrop-blur-md
              transition
              hover:border-[#D4AF37]/50
            "
          >
            More info
          </button>

          <span className="rounded-full border border-[#D4AF37]/40 bg-black/30 px-3 py-1 text-xs font-medium uppercase tracking-[0.16em] text-[#D4AF37] backdrop-blur-md">
            {libraryName}
          </span>
        </div>

      </div>

      {count > 1 && (
        <div className="absolute inset-x-0 bottom-2 flex justify-center sm:inset-x-auto sm:right-10 sm:bottom-6">
          {slides.map((slide, slideIndex) => (
            <button
              key={slide.item.id}
              type="button"
              onClick={() => goTo(slideIndex)}
              aria-label={`Show ${slide.item.title}`}
              aria-current={slideIndex === index}
              className="group flex h-11 w-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
            >
              <span aria-hidden="true" className={`h-1 rounded-full transition-all ${slideIndex === index ? "w-6 bg-[#D4AF37]" : "w-3 bg-white/40 group-hover:bg-white/70"}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
