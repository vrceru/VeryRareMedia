import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Row from "@/components/media/browse/Row";
import MediaCard from "@/components/media/browse/MediaCard";
import FeaturedMediaHero, { type HeroSlide } from "@/components/media/browse/FeaturedMediaHero";
import LiveChannelCard from "@/components/media/browse/LiveChannelCard";
import ContinueWatchingCard from "@/components/media/browse/ContinueWatchingCard";
import ContinueListeningCard from "@/components/music/ContinueListeningCard";
import RealAlbumCard from "@/components/music/RealAlbumCard";
import GameCard from "@/components/games/GameCard";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import {
  getUserViews,
  getItems,
  getLiveTvChannels,
  getResumeItems,
  getMusicLibrary,
  JellyfinUnreachableError,
} from "@/lib/jellyfin/client";
import {
  mapItem,
  isBrowsableLibrary,
  primaryItemTypeFor,
  type MediaItem,
} from "@/lib/jellyfin/mappers";
import { mapResumeTrack, mapAlbum, type ResumeTrack, type RealAlbum } from "@/lib/jellyfin/musicMappers";
import {
  mapLiveChannel,
  dedupeChannelsByName,
  type LiveChannel,
} from "@/lib/jellyfin/liveTvMappers";
import { logServerError } from "@/lib/logger";
import { getRecentlyAddedGames } from "@/lib/games/scanner";
import type { Game } from "@/lib/games";

interface LibraryRow {
  id: string;
  name: string;
  items: MediaItem[];
}

const HERO_SLIDE_COUNT = 5;

// Anime/Movies/Shows read in this fixed order under Continue Watching rather
// than whatever order Jellyfin happens to report libraries in. Anything the
// server reports that isn't one of these (a future library type) still shows,
// just after — nothing is silently dropped.
const LIBRARY_ROW_PRIORITY = ["Anime", "Movies", "Shows"];

function librarySortIndex(name: string): number {
  const index = LIBRARY_ROW_PRIORITY.indexOf(name);
  return index === -1 ? LIBRARY_ROW_PRIORITY.length : index;
}

// Each of these rows is optional on a given server — a missing TV library, no
// Live TV tuner, or nothing watched yet. A failure in one drops that row rather
// than taking the whole page down, so they are fetched independently.
async function loadOptional<T>(scope: string, load: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await load();
  } catch (error) {
    logServerError(scope, error);
    return fallback;
  }
}

export default async function BrowseHomePage() {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  const { jellyfinUserId: userId, jellyfinAccessToken: token } = session;

  let libraryRows: LibraryRow[] = [];
  let errorMessage: string | null = null;

  try {
    const views = await getUserViews(userId, token);
    const browsable = views.filter(isBrowsableLibrary);

    libraryRows = await Promise.all(
      browsable.map(async (view) => {
        // Jellyfin's /Items/Latest hides anything already played, which empties
        // this row once you've watched a small library. Sort by date added.
        const { items } = await getItems(userId, token, {
          parentId: view.Id,
          includeItemTypes: primaryItemTypeFor(view),
          sortBy: "DateCreated",
          sortOrder: "Descending",
          limit: 16,
        });
        return { id: view.Id, name: view.Name, items: items.map(mapItem) };
      })
    );
  } catch (error) {
    errorMessage =
      error instanceof JellyfinUnreachableError
        ? "Couldn't reach your media server. Check it's online."
        : "Couldn't load your libraries.";
  }

  const [liveChannels, continueWatching, continueListening, popularAlbums, recentGames] = await Promise.all([
    loadOptional<LiveChannel[]>(
      "home: live TV channels",
      async () => {
        const items = await getLiveTvChannels(userId, token, 24);
        return dedupeChannelsByName(items.map(mapLiveChannel)).slice(0, 12);
      },
      []
    ),
    loadOptional<MediaItem[]>(
      "home: continue watching",
      async () => (await getResumeItems(userId, token, "Video")).map(mapItem),
      []
    ),
    loadOptional<ResumeTrack[]>(
      "home: continue listening",
      async () => (await getResumeItems(userId, token, "Audio")).map(mapResumeTrack),
      []
    ),
    loadOptional<RealAlbum[]>(
      "home: popular albums",
      async () => {
        const musicLibrary = await getMusicLibrary(userId, token);
        if (!musicLibrary) return [];

        const { items } = await getItems(userId, token, {
          parentId: musicLibrary.Id,
          includeItemTypes: "MusicAlbum",
          sortBy: "DateCreated",
          sortOrder: "Descending",
          limit: 16,
        });
        return items.map(mapAlbum);
      },
      []
    ),
    loadOptional<Game[]>("home: recent games", () => getRecentlyAddedGames(6), []),
  ]);

  // Rotate the hero across the newest titles from whichever library has them,
  // keeping the library each one came from so the badge stays accurate.
  const heroSlides: HeroSlide[] = libraryRows
    .flatMap((row) => row.items.map((item) => ({ item, libraryName: row.name })))
    .slice(0, HERO_SLIDE_COUNT);

  const orderedLibraryRows = [...libraryRows].sort(
    (a, b) => librarySortIndex(a.name) - librarySortIndex(b.name)
  );

  return (
    <>
      {errorMessage && (
        <div className="mb-8 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorMessage}
        </div>
      )}

      {!errorMessage && libraryRows.length === 0 && (
        <div className="mb-8 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/50">
          No libraries found on this Jellyfin server yet.
        </div>
      )}

      <FeaturedMediaHero slides={heroSlides} />

      <Row title="Live Now" viewAllHref="/home/live" itemWidthClassName="w-[260px]">
        {liveChannels.map((channel) => (
          <LiveChannelCard key={channel.id} channel={channel} />
        ))}
      </Row>

      <div id="watch-history" className="scroll-mt-28">
        <Row title="Continue Watching" viewAllHref="/home" itemWidthClassName="w-[300px]">
          {continueWatching.map((item) => (
            <ContinueWatchingCard key={item.id} item={item} />
          ))}
        </Row>
      </div>

      {orderedLibraryRows.map((row) => (
        <Row key={row.id} title={`Latest ${row.name}`} viewAllHref={`/home/library/${row.id}`}>
          {row.items.map((item) => (
            <MediaCard key={item.id} item={item} />
          ))}
        </Row>
      ))}

      <div id="listening-history" className="scroll-mt-28">
        <Row title="Continue Listening" viewAllHref="/home/music" itemWidthClassName="w-[180px]">
          {continueListening.map((track) => (
            <ContinueListeningCard key={track.id} track={track} />
          ))}
        </Row>
      </div>

      <Row title="Popular Albums" viewAllHref="/home/music" itemWidthClassName="w-[180px]">
        {popularAlbums.map((album) => (
          <RealAlbumCard key={album.id} album={album} />
        ))}
      </Row>

      <Row title="Latest Games" viewAllHref="/home/games" itemWidthClassName="w-[200px]">
        {recentGames.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </Row>
    </>
  );
}
