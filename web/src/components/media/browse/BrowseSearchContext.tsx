"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

interface BrowseSearchContextValue {
  query: string;
  setQuery: (value: string) => void;
}

const BrowseSearchContext = createContext<BrowseSearchContextValue | null>(
  null
);

export function BrowseSearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");

  return (
    <BrowseSearchContext.Provider value={{ query, setQuery }}>
      {children}
    </BrowseSearchContext.Provider>
  );
}

export function useBrowseSearch(): BrowseSearchContextValue {
  const context = useContext(BrowseSearchContext);

  if (!context) {
    throw new Error("useBrowseSearch must be used within a BrowseSearchProvider");
  }

  return context;
}
