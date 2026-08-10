"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/media/browse/Sidebar";
import Header from "@/components/media/browse/Header";
import {
  BrowseSearchProvider,
  useBrowseSearch,
} from "@/components/media/browse/BrowseSearchContext";
import { MediaModalProvider } from "@/components/media/browse/MediaModalContext";
import MediaDetailModal from "@/components/media/browse/MediaDetailModal";
import Footer from "@/components/layout/Footer";
import { MusicPlayerProvider, useMusicPlayer } from "@/components/music/MusicPlayerContext";
import NowPlayingBar from "@/components/music/NowPlayingBar";
import NowPlayingView from "@/components/music/NowPlayingView";

interface BrowseChromeProps {
  children: ReactNode;
  libraries: { id: string; name: string }[];
}

// Scoped to the whole /home tree (not just /home/music) so music keeps
// playing while browsing other tabs. /watch/[itemId] is a separate top-level
// route with no shared layout, so navigating there unmounts this provider
// entirely and stops playback — that's the intended way music (and any
// active listen party) stops when you go watch something.
function BrowseChrome({ children, libraries }: BrowseChromeProps) {
  const { query, setQuery } = useBrowseSearch();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { currentTrack } = useMusicPlayer();
  const pathname = usePathname();
  const onMusicPage = pathname?.startsWith("/home/music") ?? false;
  // Extra clearance is only needed on the Music page itself, where the full
  // width bar is shown. Elsewhere, playback shows as a small floating
  // draggable card that doesn't need dedicated page padding.
  const needsPlayerClearance = currentTrack && onMusicPage;

  return (
    <main
      className="
        min-h-screen
        bg-black
        text-white
      "
    >

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} libraries={libraries} />

      <Header
        query={query}
        onQueryChange={setQuery}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
      />


      <section
        className={`px-10 pt-32 ${needsPlayerClearance ? "pb-32" : "pb-16"}`}
      >
        {children}
      </section>

      <Footer />

      <MediaDetailModal />

      <NowPlayingBar />
      <NowPlayingView />

    </main>
  );
}

interface BrowseLayoutClientProps {
  children: ReactNode;
  libraries: { id: string; name: string }[];
}

export default function BrowseLayoutClient({ children, libraries }: BrowseLayoutClientProps) {
  return (
    <MusicPlayerProvider>
      <BrowseSearchProvider>
        <MediaModalProvider>
          <BrowseChrome libraries={libraries}>{children}</BrowseChrome>
        </MediaModalProvider>
      </BrowseSearchProvider>
    </MusicPlayerProvider>
  );
}
