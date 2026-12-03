"use client";

import { Fragment, useState, type ReactNode } from "react";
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
import MobileBrowseDock from "@/components/media/browse/MobileBrowseDock";
import hud from "@/components/media/browse/MobileHud.module.css";

interface BrowseChromeProps {
  accountId: string;
  profile: ReactNode;
  username: string;
  isAdmin: boolean;
  children: ReactNode;
  libraries: { id: string; name: string }[];
}

// Scoped to the whole /home tree (not just /home/music) so music keeps
// playing while browsing other tabs. /watch/[itemId] is a separate top-level
// route with no shared layout, so navigating there unmounts this provider
// entirely and stops playback — that's the intended way music (and any
// active listen party) stops when you go watch something.
function BrowseChrome({ children, libraries, profile, username, isAdmin }: BrowseChromeProps) {
  const { query, setQuery } = useBrowseSearch();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [partyMenuOpen, setPartyMenuOpen] = useState(false);
  const { currentTrack, isExpanded } = useMusicPlayer();
  const pathname = usePathname();
  const onMusicPage = pathname?.startsWith("/home/music") ?? false;
  // Extra clearance is only needed on the Music page itself, where the full
  // width bar is shown. Elsewhere, playback shows as a small floating
  // draggable card that doesn't need dedicated page padding.
  const needsPlayerClearance = currentTrack && onMusicPage;

  return (
    <main
      className={`${hud.shell}
        min-h-screen
        bg-black
        text-white hud:overflow-x-clip
      `}
    >

      <div className="hud:hidden">
        <Sidebar closeOnNavigate={false} open={sidebarOpen} onClose={() => setSidebarOpen(false)} libraries={libraries} />
      </div>

      <Header
        profile={<Fragment key={pathname}>{profile}</Fragment>}
        query={query}
        onQueryChange={setQuery}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
        partyMenuOpen={partyMenuOpen}
        setPartyMenuOpen={setPartyMenuOpen}
      />


      <section
        className={`px-4 pt-28 sm:px-10 sm:pt-32 ${needsPlayerClearance ? "pb-32" : "pb-16"} hud:pt-[calc(4.25rem+env(safe-area-inset-top))]`}
      >
        {children}
      </section>

      {onMusicPage ? <div className="hud:hidden"><Footer /></div> : <Footer />}

      <div className={`${hud.clearance} hidden hud:block ${currentTrack ? hud.withMini : ""}`} aria-hidden="true" />

      {!isExpanded && (
        <MobileBrowseDock
          key={pathname}
          libraries={libraries}
          username={username}
          isAdmin={isAdmin}
          onWatchTogether={() => setPartyMenuOpen(true)}
        />
      )}

      <MediaDetailModal />

      <NowPlayingBar />
      <NowPlayingView />

    </main>
  );
}

export default function BrowseLayoutClient(props: BrowseChromeProps) {
  return (
    <MusicPlayerProvider accountId={props.accountId}>
      <BrowseSearchProvider>
        <MediaModalProvider>
          <BrowseChrome {...props} />
        </MediaModalProvider>
      </BrowseSearchProvider>
    </MusicPlayerProvider>
  );
}
