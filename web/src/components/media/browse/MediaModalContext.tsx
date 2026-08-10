"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { MediaItem } from "@/lib/jellyfin/mappers";

interface MediaModalContextValue {
  activeItem: MediaItem | null;
  openItem: (item: MediaItem) => void;
  close: () => void;
}

const MediaModalContext = createContext<MediaModalContextValue | null>(null);

export function MediaModalProvider({ children }: { children: ReactNode }) {
  const [activeItem, setActiveItem] = useState<MediaItem | null>(null);

  return (
    <MediaModalContext.Provider
      value={{
        activeItem,
        openItem: setActiveItem,
        close: () => setActiveItem(null),
      }}
    >
      {children}
    </MediaModalContext.Provider>
  );
}

export function useMediaModal(): MediaModalContextValue {
  const context = useContext(MediaModalContext);

  if (!context) {
    throw new Error("useMediaModal must be used within a MediaModalProvider");
  }

  return context;
}
