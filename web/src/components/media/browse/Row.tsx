"use client";

import Link from "next/link";
import { Children, useRef, type ReactElement, type ReactNode, type WheelEvent } from "react";

interface RowProps<T extends { id: string }> {
  title: string;
  viewAllHref: string;
  itemWidthClassName?: string;
  // Either pass `items` + `renderItem` (callback — client-rendered parents
  // only, since functions can't cross the Server->Client boundary), or pass
  // already-rendered `children` (works from a Server Component parent).
  items?: T[];
  renderItem?: (item: T) => ReactNode;
  children?: ReactNode;
}

export default function Row<T extends { id: string }>({
  title,
  viewAllHref,
  items,
  renderItem,
  itemWidthClassName = "w-[180px]",
  children,
}: RowProps<T>) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByAmount(direction: 1 | -1) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: direction * scroller.clientWidth * 0.8, behavior: "smooth" });
  }

  // Most desktop mice only have a vertical wheel, and the scrollbar here is
  // hidden for a cleaner look — without this, a row with no touch/trackpad
  // input is effectively unscrollable past what's on screen.
  function handleWheel(event: WheelEvent<HTMLDivElement>) {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (scroller.scrollWidth <= scroller.clientWidth) return;
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    event.preventDefault();
    scroller.scrollLeft += event.deltaY;
  }

  const cells = children
    ? Children.toArray(children).map((child, index) => (
        <div
          key={(child as ReactElement).key ?? index}
          className={`${itemWidthClassName} shrink-0`}
        >
          {child}
        </div>
      ))
    : (items ?? []).map((item) => (
        <div key={item.id} className={`${itemWidthClassName} shrink-0`}>
          {renderItem?.(item)}
        </div>
      ));

  if (cells.length === 0) {
    return null;
  }

  return (
    <section className="mb-8">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">{title}</h2>

        <Link
          href={viewAllHref}
          className="ml-2 shrink-0 text-sm font-medium text-white/60 transition hover:text-[#D4AF37]"
        >
          View All →
        </Link>
      </div>

      <div className="group relative -mx-4 sm:-mx-6">
        <div
          ref={scrollerRef}
          onWheel={handleWheel}
          className="
            flex
            gap-3 sm:gap-5
            overflow-x-auto
            scroll-smooth
            px-4 sm:px-6
            py-5
            [scrollbar-width:none]
            [&::-webkit-scrollbar]:hidden
          "
        >
          {cells}
        </div>

        <button
          type="button"
          onClick={() => scrollByAmount(-1)}
          aria-label={`Scroll ${title} left`}
          className="
            absolute
            left-2
            top-1/2
            z-20
            hidden
            h-10
            w-10
            -translate-y-1/2
            items-center
            justify-center
            rounded-full
            border
            border-white/10
            bg-black/60
            text-white/80
            backdrop-blur-md
            transition
            hover:bg-black/80
            hover:text-white
            sm:group-hover:flex
          "
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => scrollByAmount(1)}
          aria-label={`Scroll ${title} right`}
          className="
            absolute
            right-2
            top-1/2
            z-20
            hidden
            h-10
            w-10
            -translate-y-1/2
            items-center
            justify-center
            rounded-full
            border
            border-white/10
            bg-black/60
            text-white/80
            backdrop-blur-md
            transition
            hover:bg-black/80
            hover:text-white
            sm:group-hover:flex
          "
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    </section>
  );
}
