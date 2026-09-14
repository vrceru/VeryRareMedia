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

  // Fallback progress belongs to the sources it was made against, so it has to
  // be dropped when they change. Without this, a long-lived instance whose
  // sources change — the now-playing artwork in NowPlayingBar is the same
  // component across every track — stays stuck on its placeholder for good:
  // one track whose album art 404s advances the index, and every later track
  // then renders as exhausted no matter how loadable its own artwork is.
  //
  // Compared by value, not identity: callers pass a fresh array literal on
  // every render. Same render-time state sync used for roomCode in
  // useListenParty/useWatchParty and the search query in Header.
  const sourcesKey = sources.join("\n");
  const [syncedSourcesKey, setSyncedSourcesKey] = useState(sourcesKey);
  if (sourcesKey !== syncedSourcesKey) {
    setSyncedSourcesKey(sourcesKey);
    setIndex(0);
  }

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
