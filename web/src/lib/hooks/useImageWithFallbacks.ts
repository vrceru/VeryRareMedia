"use client";

import { useCallback, useState } from "react";

// An <img> in server-rendered markup often finishes loading — or fails — before
// React hydrates and attaches onError, so that handler alone silently misses the
// failure and the browser's broken-image icon stays on screen.
//
// The returned `ref` is a callback ref: React runs it the moment it attaches the
// element, which is the earliest point at which an already-failed image can be
// spotted. Every later attempt is covered by onError.
//
// `sources` are tried in order; `exhausted` means every one failed and the
// caller should render its own placeholder.
export function useImageWithFallbacks(sources: string[]) {
  const [index, setIndex] = useState(0);

  const advance = useCallback(() => setIndex((current) => current + 1), []);

  const attach = useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.naturalWidth === 0) advance();
    },
    [advance]
  );

  return {
    attachRef: attach,
    src: sources[index],
    exhausted: index >= sources.length,
    onError: advance,
  };
}
