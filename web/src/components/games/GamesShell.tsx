"use client";

import type { ReactNode } from "react";
import GamesFilterRail from "@/components/games/GamesFilterRail";

interface GamesShellProps {
  children: ReactNode;
  platforms: string[];
}

export default function GamesShell({ children, platforms }: GamesShellProps) {
  return (
    <div className="flex items-start gap-6">
      <div className="sticky top-32 hidden h-[calc(100vh-9rem)] shrink-0 md:block">
        <GamesFilterRail platforms={platforms} />
      </div>

      <div className="min-w-0 flex-1 space-y-10">{children}</div>
    </div>
  );
}
