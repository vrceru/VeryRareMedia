"use client";

import { useEffect, useRef, useState, type Dispatch, type FormEvent, type ReactNode, type SetStateAction } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import MediaIcon from "@/components/branding/MediaIcon";
import SearchIcon from "@/components/ui/SearchIcon";
import HomeIcon from "@/components/ui/HomeIcon";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { browseBackTarget } from "@/lib/browseNavigation";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import { useMediaModal } from "@/components/media/browse/MediaModalContext";
import { resolvePlaybackTarget } from "@/lib/watchParty/resolvePlaybackTarget";
import type { MediaItem } from "@/lib/jellyfin/mappers";
import type { RealAlbum, RealArtist } from "@/lib/jellyfin/musicMappers";
import type { WatchPartyRoomSummary } from "@/lib/watchParty/types";

const ACTIVE_ROOMS_POLL_MS = 5000;

type BrowserNavigation = {
  currentEntry: { index: number } | null;
  entries: () => { url: string | null }[];
};

function BackChevron({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface SearchResults {
  items: MediaItem[];
  albums: RealAlbum[];
  artists: RealArtist[];
}

const EMPTY_RESULTS: SearchResults = { items: [], albums: [], artists: [] };

function PartyResultArt({ itemId, title }: { itemId: string; title: string }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${itemId}`]);

  return (
    <div
      className={`
        relative
        flex
        h-8
        w-8
        shrink-0
        items-center
        justify-center
        overflow-hidden
        rounded-md
        bg-gradient-to-br
        text-[8px]
        font-semibold
        text-white/50
        ${cardGradientFor(itemId)}
      `}
    >
      {!exhausted && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={attachRef}
          src={src}
          alt=""
          onError={onError}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {exhausted && initialsFor(title)}
    </div>
  );
}

function RoomListItem({ room, onJoin }: { room: WatchPartyRoomSummary; onJoin: (room: WatchPartyRoomSummary) => void }) {
  const [title, setTitle] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/jellyfin/items/${room.itemId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { item: MediaItem } | null) => {
        if (!cancelled && data) setTitle(data.item.title);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [room.itemId]);

  return (
    <button
      onClick={() => onJoin(room)}
      className="
        flex
        w-full
        items-center
        gap-2
        rounded-lg
        px-2
        py-1.5
        text-left
        transition
        hover:bg-white/5
      "
    >
      <PartyResultArt itemId={room.itemId} title={title ?? ""} />

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium text-white">{title ?? "Loading…"}</p>
        <p className="truncate text-[10px] text-white/40">
          {room.participantCount} {room.participantCount === 1 ? "person" : "people"} watching
        </p>
      </div>
    </button>
  );
}

interface HeaderProps {
  profile: ReactNode;
  query: string;
  onQueryChange: (value: string) => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  partyMenuOpen: boolean;
  setPartyMenuOpen: Dispatch<SetStateAction<boolean>>;
}

const SEARCH_DEBOUNCE_MS = 300;

export default function Header({
  profile,
  query,
  onQueryChange,
  sidebarOpen,
  onToggleSidebar,
  partyMenuOpen,
  setPartyMenuOpen,
}: HeaderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { openItem } = useMediaModal();
  const [results, setResults] = useState<SearchResults>(EMPTY_RESULTS);
  const [searching, setSearching] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const mobileBackRef = useRef<HTMLButtonElement>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [partyMode, setPartyMode] = useState<"start" | "join">("start");
  const [partyCode, setPartyCode] = useState("");
  const [joiningParty, setJoiningParty] = useState(false);
  const [partyError, setPartyError] = useState<string | null>(null);
  const [partyQuery, setPartyQuery] = useState("");
  const [partySearchResults, setPartySearchResults] = useState<MediaItem[]>([]);
  const [partySearching, setPartySearching] = useState(false);
  const [startingPartyId, setStartingPartyId] = useState<string | null>(null);
  const [activeRooms, setActiveRooms] = useState<WatchPartyRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const partyBoxRef = useRef<HTMLDivElement>(null);

  function goBack() {
    if (partyMenuOpen) {
      setPartyMenuOpen(false);
      return;
    }
    if (mobileSearchOpen) {
      setMobileSearchOpen(false);
      setResultsOpen(false);
      return;
    }

    const navigation = (window as Window & { navigation?: BrowserNavigation }).navigation;
    const index = navigation?.currentEntry?.index ?? 0;
    const previous = index > 0 ? navigation?.entries()[index - 1]?.url : undefined;
    const current = new URL(window.location.href);
    const target = browseBackTarget(current, previous);
    if (target === null) router.back();
    else if (target !== current.pathname || current.search || current.hash) router.replace(target);
  }

  useEffect(() => {
    if (mobileSearchOpen) searchInputRef.current?.focus();
  }, [mobileSearchOpen]);

  const trimmedQuery = query.trim();
  const [syncedQuery, setSyncedQuery] = useState(trimmedQuery);
  if (trimmedQuery !== syncedQuery) {
    setSyncedQuery(trimmedQuery);
    if (trimmedQuery.length === 0) {
      setResults(EMPTY_RESULTS);
      setSearching(false);
    } else {
      setSearching(true);
    }
  }

  useEffect(() => {
    const term = query.trim();

    if (term.length === 0) {
      return;
    }

    const timeout = setTimeout(() => {
      fetch(`/api/jellyfin/search?q=${encodeURIComponent(term)}`)
        .then((res) => (res.ok ? res.json() : EMPTY_RESULTS))
        .then((data: SearchResults) => setResults(data))
        .catch(() => setResults(EMPTY_RESULTS))
        .finally(() => setSearching(false));
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!searchBoxRef.current?.contains(event.target as Node)) {
        setResultsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (!partyBoxRef.current?.contains(event.target as Node) && !mobileBackRef.current?.contains(event.target as Node)) {
        setPartyMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [setPartyMenuOpen]);

  const trimmedPartyQuery = partyQuery.trim();
  const [syncedPartyQuery, setSyncedPartyQuery] = useState(trimmedPartyQuery);
  if (trimmedPartyQuery !== syncedPartyQuery) {
    setSyncedPartyQuery(trimmedPartyQuery);
    if (trimmedPartyQuery.length === 0) {
      setPartySearchResults([]);
      setPartySearching(false);
    } else {
      setPartySearching(true);
    }
  }

  useEffect(() => {
    if (!partyMenuOpen || partyMode !== "start") return;
    const term = partyQuery.trim();
    if (term.length === 0) return;

    const timeout = setTimeout(() => {
      fetch(`/api/jellyfin/search?q=${encodeURIComponent(term)}`)
        .then((res) => (res.ok ? res.json() : EMPTY_RESULTS))
        .then((data: SearchResults) => setPartySearchResults(data.items))
        .catch(() => setPartySearchResults([]))
        .finally(() => setPartySearching(false));
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeout);
  }, [partyQuery, partyMenuOpen, partyMode]);

  const roomsListShown = partyMenuOpen && partyMode === "join";
  const [wasRoomsListShown, setWasRoomsListShown] = useState(roomsListShown);
  if (roomsListShown !== wasRoomsListShown) {
    setWasRoomsListShown(roomsListShown);
    if (roomsListShown) setLoadingRooms(true);
  }

  useEffect(() => {
    if (!roomsListShown) return;

    let cancelled = false;

    function loadRooms() {
      fetch("/api/watch-party")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { rooms: WatchPartyRoomSummary[] } | null) => {
          if (!cancelled && data) setActiveRooms(data.rooms);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoadingRooms(false);
        });
    }

    loadRooms();
    const interval = setInterval(loadRooms, ACTIVE_ROOMS_POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [roomsListShown]);

  function handleJoinRoom(room: WatchPartyRoomSummary) {
    closePartyMenu();
    router.push(`/watch/${room.itemId}?party=${room.roomCode}`);
  }

  function closePartyMenu() {
    setPartyMenuOpen(false);
    setPartyQuery("");
    setPartySearchResults([]);
    setPartyCode("");
    setPartyError(null);
  }

  async function handleStartParty(item: MediaItem) {
    if (startingPartyId) return;

    setStartingPartyId(item.id);
    setPartyError(null);
    try {
      const targetId = await resolvePlaybackTarget(item.id, item.type);
      if (!targetId) throw new Error("Couldn't find a playable episode");

      const response = await fetch("/api/watch-party", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: targetId }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Could not start the video session");
      }

      const { roomCode } = (await response.json()) as { roomCode: string };

      // Best-effort only: the Clipboard API is unavailable outside secure
      // contexts (e.g. plain http:// on a LAN IP, not just localhost/https),
      // where navigator.clipboard is undefined and would otherwise throw
      // here and abort the redirect below over a copy that's just a nicety.
      if (navigator.clipboard?.writeText) {
        const shareUrl = `${window.location.origin}/watch/${targetId}?party=${roomCode}`;
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
      }

      closePartyMenu();
      router.push(`/watch/${targetId}?party=${roomCode}`);
    } catch (error) {
      setPartyError(error instanceof Error ? error.message : "Could not start the video session");
      setStartingPartyId(null);
    }
  }

  async function handleJoinParty(event: FormEvent) {
    event.preventDefault();
    const code = partyCode.trim().toUpperCase();
    if (!code || joiningParty) return;

    setJoiningParty(true);
    setPartyError(null);

    try {
      const response = await fetch(`/api/watch-party/${code}`);
      if (!response.ok) {
        setPartyError("That code wasn't found.");
        return;
      }
      const { itemId } = (await response.json()) as { itemId: string };
      closePartyMenu();
      router.push(`/watch/${itemId}?party=${code}`);
    } catch {
      setPartyError("Couldn't reach the server.");
    } finally {
      setJoiningParty(false);
    }
  }

  function handleSelectResult(item: MediaItem) {
    openItem(item);
    setResultsOpen(false);
    onQueryChange("");
  }

  function handleSelectAlbum(album: RealAlbum) {
    router.push(`/home/music/album/${album.id}`);
    setResultsOpen(false);
    onQueryChange("");
  }

  function handleSelectArtist(artist: RealArtist) {
    router.push(`/home/music/artist/${artist.id}`);
    setResultsOpen(false);
    onQueryChange("");
  }

  const hasResults = results.items.length > 0 || results.albums.length > 0 || results.artists.length > 0;

  return (
    <header
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        setMobileSearchOpen(false);
        setPartyMenuOpen(false);
      }}
      className={`
        fixed
        left-0
        top-0
        z-50
        flex
        h-24
        w-full
        items-center
        gap-x-2 sm:gap-4 lg:gap-6
        border-b
        border-white/10
        bg-black/20
        px-4 sm:px-8
        backdrop-blur-2xl
        hud:justify-center hud:h-[calc(3.25rem+env(safe-area-inset-top))]
        hud:border-none hud:bg-transparent hud:backdrop-filter-none
        hud:pt-[env(safe-area-inset-top)] ${partyMenuOpen ? "hud:z-[60]" : ""}
      `}
    >

      {/* Menu Button */}
      <button
        id="sidebar-toggle-button"
        onClick={onToggleSidebar}
        aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
        aria-pressed={sidebarOpen}
        title={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
        className="
          flex
          h-10
          w-10
          shrink-0
          items-center
          justify-center
          rounded-full
          border
          border-white/10
          bg-black/20
          text-xl
          text-white/70
          backdrop-blur-xl
          transition
          hover:bg-black/30
          hover:text-white
          hud:hidden
        "
      >
        {sidebarOpen ? "✕" : "☰"}
      </button>


      {/* VRM Logo */}
      <div
        className="
          col-start-2 row-start-1 flex
          h-12 sm:h-24 hud:h-auto
          w-auto
          shrink-0
          items-center
          justify-start sm:justify-center
          hud:[&>div]:h-12 hud:[&_img]:max-w-full hud:[&_img]:h-auto hud:[&_img]:max-h-8
          hud:[&_img]:drop-shadow-[0_0_5px_#fff4]
        "
      >
        <MediaIcon />
      </div>

      {(pathname !== "/home" || mobileSearchOpen || partyMenuOpen) && (
        <button ref={mobileBackRef} type="button" onClick={goBack} aria-label="Go back" title="Go back"
          className="absolute bottom-1 left-[max(0.5rem,env(safe-area-inset-left))] hidden size-11 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-md focus-visible:outline-white hud:flex">
          <BackChevron className="size-5" />
        </button>
      )}

      <button
        type="button"
        aria-label={mobileSearchOpen ? "Close search" : "Search"}
        aria-expanded={mobileSearchOpen}
        onClick={() => setMobileSearchOpen((open) => !open)}
        className="absolute right-[max(0.5rem,env(safe-area-inset-right))] bottom-1 hidden size-11 items-center justify-center rounded-full text-white drop-shadow-md focus-visible:outline-white hud:flex"
      >
        {mobileSearchOpen ? <span aria-hidden="true" className="text-xl">×</span> : <SearchIcon className="size-5" />}
      </button>

      {/* Search */}
      <div
        className={`
          flex
          col-span-4 row-start-2 min-w-0 flex-1
          items-center
          justify-center
          gap-3
          hud:absolute hud:inset-x-3 hud:top-full hud:pt-1
          ${mobileSearchOpen ? "hud:flex" : "hud:hidden"}
        `}
      >
        <div className="hidden shrink-0 items-center gap-1.5 sm:flex hud:hidden">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            title="Go back"
            className="
              flex
              h-10
              w-10
              items-center
              justify-center
              rounded-full
              border
              border-white/10
              bg-black/20
              text-white/70
              backdrop-blur-xl
              transition
              hover:bg-black/30
              hover:text-white
            "
          >
            <BackChevron className="size-4" />
          </button>

          <button
            type="button"
            onClick={() => router.forward()}
            aria-label="Go forward"
            title="Go forward"
            className="
              flex
              h-10
              w-10
              items-center
              justify-center
              rounded-full
              border
              border-white/10
              bg-black/20
              text-white/70
              backdrop-blur-xl
              transition
              hover:bg-black/30
              hover:text-white
            "
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <Link
            href="/home"
            aria-label="Home"
            title="Home"
            className="
              flex
              h-10
              w-10
              items-center
              justify-center
              rounded-full
              border
              border-white/10
              bg-black/20
              text-white/70
              backdrop-blur-xl
              transition
              hover:bg-black/30
              hover:text-white
            "
          >
            <HomeIcon className="h-4 w-4" />
          </Link>
        </div>

        <div ref={searchBoxRef} className="relative w-full max-w-xl">
          <div
            className="
              flex
              w-full
              items-center
              gap-3
              rounded-full
              border
              border-white/10
              bg-black/20
              px-5
              py-3
              text-white/50
              backdrop-blur-xl
              transition
              focus-within:border-[#D4AF37]/40
              hover:border-white/20
              hover:bg-black/30
            "
          >
            <SearchIcon className="h-4 w-4 shrink-0 text-white/40" />

            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(event) => {
                onQueryChange(event.target.value);
                setResultsOpen(true);
              }}
              onFocus={() => setResultsOpen(true)}
              placeholder="Search movies, shows, albums, artists..."
              className="
                w-full
                bg-transparent
                text-sm
                text-white
                placeholder:text-white/50
                focus:outline-none
              "
            />
          </div>

          {resultsOpen && query.trim().length > 0 && (
            <div
              className="
                absolute
                left-0
                right-0
                top-14
                max-h-96
                overflow-y-auto
                rounded-2xl
                border
                border-white/10
                bg-black/95
                p-2
                shadow-[0_20px_60px_rgba(0,0,0,0.6)]
                backdrop-blur-2xl
              "
            >
              {searching && (
                <p className="px-3 py-3 text-sm text-white/40">Searching…</p>
              )}

              {!searching && !hasResults && (
                <p className="px-3 py-3 text-sm text-white/40">No results.</p>
              )}

              {!searching &&
                results.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelectResult(item)}
                    className="
                      flex
                      w-full
                      items-center
                      gap-3
                      rounded-lg
                      px-3
                      py-2
                      text-left
                      transition
                      hover:bg-white/5
                    "
                  >
                    <div
                      className={`
                        flex
                        h-10
                        w-10
                        shrink-0
                        items-center
                        justify-center
                        rounded-md
                        bg-gradient-to-br
                        text-[9px]
                        font-semibold
                        text-white/50
                        ${cardGradientFor(item.id)}
                      `}
                    >
                      {initialsFor(item.title)}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{item.title}</p>
                      <p className="truncate text-xs text-white/40">
                        {item.type}
                        {item.year ? ` · ${item.year}` : ""}
                      </p>
                    </div>
                  </button>
                ))}

              {!searching &&
                results.albums.map((album) => (
                  <button
                    key={album.id}
                    onClick={() => handleSelectAlbum(album)}
                    className="
                      flex
                      w-full
                      items-center
                      gap-3
                      rounded-lg
                      px-3
                      py-2
                      text-left
                      transition
                      hover:bg-white/5
                    "
                  >
                    <div
                      className={`
                        flex
                        h-10
                        w-10
                        shrink-0
                        items-center
                        justify-center
                        rounded-md
                        bg-gradient-to-br
                        text-[9px]
                        font-semibold
                        text-white/50
                        ${cardGradientFor(album.id)}
                      `}
                    >
                      {initialsFor(album.title)}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{album.title}</p>
                      <p className="truncate text-xs text-white/40">
                        Album{album.artistName ? ` · ${album.artistName}` : ""}
                      </p>
                    </div>
                  </button>
                ))}

              {!searching &&
                results.artists.map((artist) => (
                  <button
                    key={artist.id}
                    onClick={() => handleSelectArtist(artist)}
                    className="
                      flex
                      w-full
                      items-center
                      gap-3
                      rounded-lg
                      px-3
                      py-2
                      text-left
                      transition
                      hover:bg-white/5
                    "
                  >
                    <div
                      className={`
                        flex
                        h-10
                        w-10
                        shrink-0
                        items-center
                        justify-center
                        rounded-full
                        bg-gradient-to-br
                        text-[9px]
                        font-semibold
                        text-white/50
                        ${cardGradientFor(artist.id)}
                      `}
                    >
                      {initialsFor(artist.name)}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-white">{artist.name}</p>
                      <p className="truncate text-xs text-white/40">Artist</p>
                    </div>
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>


      {/* Video Sessions */}
      <div ref={partyBoxRef} className="relative col-start-3 row-start-1 shrink-0">
        <button
          onClick={() => setPartyMenuOpen((open) => !open)}
          aria-label="Video Sessions"
          title="Video Sessions"
          aria-expanded={partyMenuOpen}
          className="
            flex
            h-10
            w-10
            items-center
            justify-center
            rounded-full
            border
            border-white/10
            bg-black/20
            text-white/70
            backdrop-blur-xl
            transition
            hover:bg-black/30
            hover:text-white
            hud:hidden
          "
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="M17 20h5v-2a4 4 0 0 0-3-3.87M9 20H4v-2a4 4 0 0 1 3-3.87m6-8.13a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm-6 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        {partyMenuOpen && (
          <div
            className={`
              absolute
              right-0
              top-14
              w-72
              rounded-2xl
              border
              border-white/10
              bg-black/95
              p-4
              shadow-[0_20px_60px_rgba(0,0,0,0.6)]
              backdrop-blur-2xl
              hud:fixed hud:top-auto hud:right-[max(0.75rem,env(safe-area-inset-right))]
              hud:bottom-[var(--vrm-dock-inset)] hud:left-[max(0.75rem,env(safe-area-inset-left))]
              hud:w-auto hud:max-w-md hud:mx-auto hud:max-h-[calc(100dvh-7rem)] hud:overflow-y-auto
              hud:bg-black/80
            `}
          >
            <div className="mb-2 hidden items-center justify-between hud:flex">
              <h2 className="font-semibold">Video Sessions</h2>
              <button type="button" className="size-11 rounded-full text-xl hover:bg-white/10" aria-label="Close Video Sessions" onClick={() => setPartyMenuOpen(false)}>×</button>
            </div>
            <div className="mb-3 flex rounded-full border border-white/10 bg-white/5 p-1">
              <button
                type="button"
                onClick={() => {
                  setPartyMode("start");
                  setPartyError(null);
                }}
                className={`
                  flex-1
                  rounded-full
                  px-3
                  py-1.5
                  text-xs
                  font-semibold
                  transition
                  ${partyMode === "start" ? "bg-white text-black" : "text-white/60 hover:text-white"}
                `}
              >
                Start
              </button>
              <button
                type="button"
                onClick={() => {
                  setPartyMode("join");
                  setPartyError(null);
                }}
                className={`
                  flex-1
                  rounded-full
                  px-3
                  py-1.5
                  text-xs
                  font-semibold
                  transition
                  ${partyMode === "join" ? "bg-white text-black" : "text-white/60 hover:text-white"}
                `}
              >
                Join
              </button>
            </div>

            {partyMode === "start" ? (
              <div>
                <input
                  type="text"
                  value={partyQuery}
                  onChange={(event) => setPartyQuery(event.target.value)}
                  placeholder="Search a movie or show..."
                  className="
                    w-full
                    rounded-lg
                    border
                    border-white/10
                    bg-white/5
                    px-3
                    py-2
                    text-sm
                    text-white
                    placeholder:text-white/30
                    focus:border-[#D4AF37]/40
                    focus:outline-none
                  "
                />

                <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">
                  {partySearching && (
                    <p className="px-1 py-2 text-xs text-white/40">Searching…</p>
                  )}

                  {!partySearching && trimmedPartyQuery.length === 0 && (
                    <p className="px-1 py-2 text-xs text-white/30">
                      Find a title to start watching together.
                    </p>
                  )}

                  {!partySearching &&
                    trimmedPartyQuery.length > 0 &&
                    partySearchResults.length === 0 && (
                      <p className="px-1 py-2 text-xs text-white/40">No results.</p>
                    )}

                  {!partySearching &&
                    partySearchResults.map((item) => (
                      <button
                        key={item.id}
                        onClick={() => handleStartParty(item)}
                        disabled={startingPartyId !== null}
                        className="
                          flex
                          w-full
                          items-center
                          gap-2
                          rounded-lg
                          px-2
                          py-1.5
                          text-left
                          transition
                          hover:bg-white/5
                          disabled:cursor-not-allowed
                          disabled:opacity-50
                        "
                      >
                        <PartyResultArt itemId={item.id} title={item.title} />

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-white">{item.title}</p>
                          <p className="truncate text-[10px] text-white/40">
                            {item.type}
                            {item.year ? ` · ${item.year}` : ""}
                          </p>
                        </div>

                        {startingPartyId === item.id && (
                          <span className="shrink-0 text-[10px] text-white/40">Starting…</span>
                        )}
                      </button>
                    ))}
                </div>

                {partyError && <p className="mt-2 text-xs text-red-400">{partyError}</p>}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {loadingRooms && activeRooms.length === 0 && (
                    <p className="px-1 py-2 text-xs text-white/40">Looking for active rooms…</p>
                  )}

                  {!loadingRooms && activeRooms.length === 0 && (
                    <p className="px-1 py-2 text-xs text-white/30">No active rooms right now.</p>
                  )}

                  {activeRooms.map((room) => (
                    <RoomListItem key={room.roomCode} room={room} onJoin={handleJoinRoom} />
                  ))}
                </div>

                <div className="h-px bg-white/10" />

                <form onSubmit={handleJoinParty} className="space-y-2">
                <input
                  type="text"
                  value={partyCode}
                  onChange={(event) => {
                    setPartyCode(event.target.value);
                    setPartyError(null);
                  }}
                  placeholder="Or enter a room code"
                  maxLength={6}
                  autoCapitalize="characters"
                  className="
                    w-full
                    rounded-lg
                    border
                    border-white/10
                    bg-white/5
                    px-3
                    py-2
                    text-sm
                    uppercase
                    tracking-widest
                    text-white
                    placeholder:text-white/30
                    placeholder:normal-case
                    placeholder:tracking-normal
                    focus:border-[#D4AF37]/40
                    focus:outline-none
                  "
                />

                {partyError && <p className="text-xs text-red-400">{partyError}</p>}

                <button
                  type="submit"
                  disabled={!partyCode.trim() || joiningParty}
                  className="
                    w-full
                    rounded-lg
                    bg-white
                    px-3
                    py-2
                    text-sm
                    font-semibold
                    text-black
                    transition
                    hover:bg-white/90
                    disabled:cursor-not-allowed
                    disabled:opacity-40
                  "
                >
                  {joiningParty ? "Joining…" : "Join"}
                </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {profile && <div className="hud:hidden">{profile}</div>}
    </header>
  );
}
