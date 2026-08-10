import type { ReactNode } from "react";
import GamesShell from "@/components/games/GamesShell";
import { getPlatforms } from "@/lib/games/scanner";

export default async function GamesLayout({ children }: { children: ReactNode }) {
  const platforms = await getPlatforms();

  return <GamesShell platforms={platforms}>{children}</GamesShell>;
}
