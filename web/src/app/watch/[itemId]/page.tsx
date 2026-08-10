import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import VideoPlayer from "@/components/media/player/VideoPlayer";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getItem } from "@/lib/jellyfin/client";
import { findAdjacentEpisodeIds, mapItem } from "@/lib/jellyfin/mappers";
import { getSeriesSeasons } from "@/lib/jellyfin/seasons";
import { logServerError } from "@/lib/logger";
import { findIntroWindow, TICKS_PER_SECOND, type IntroWindow } from "@/lib/playback";

// Deliberately outside the /home layout: playback is full-screen, so loading the
// sidebar's library list behind it would be wasted work.
export default async function WatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ itemId: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  const { itemId } = await params;
  const { from } = await searchParams;

  // Only same-origin paths are honoured, so a crafted link can't turn the back
  // button into an off-site redirect.
  const backHref = from?.startsWith("/") && !from.startsWith("//") ? from : "/home";

  let title = "Now playing";
  let subtitle: string | undefined;
  let startPositionSeconds = 0;
  let introWindow: IntroWindow | null = null;
  let previousEpisodeId: string | null = null;
  let nextEpisodeId: string | null = null;

  try {
    const raw = await getItem(session.jellyfinUserId, session.jellyfinAccessToken, itemId);
    const item = mapItem(raw);

    title = item.title;
    subtitle =
      item.type === "Episode" && item.seriesName
        ? `${item.seriesName} · S${item.seasonNumber ?? 1}:E${item.episodeNumber ?? 1}`
        : [item.year, item.runtime].filter(Boolean).join(" · ") || undefined;

    startPositionSeconds = Math.floor(
      (raw.UserData?.PlaybackPositionTicks ?? 0) / TICKS_PER_SECOND
    );

    introWindow = findIntroWindow(raw.Chapters);

    if (item.type === "Episode" && item.seriesId) {
      const seasons = await getSeriesSeasons(session.jellyfinUserId, session.jellyfinAccessToken, item.seriesId);
      const adjacent = findAdjacentEpisodeIds(seasons, itemId);
      previousEpisodeId = adjacent.previousEpisodeId;
      nextEpisodeId = adjacent.nextEpisodeId;
    }
  } catch (error) {
    // A missing title is cosmetic — the player can still negotiate the stream.
    logServerError(`watch: ${itemId}`, error);
  }

  return (
    <VideoPlayer
      itemId={itemId}
      title={title}
      subtitle={subtitle}
      backHref={backHref}
      startPositionSeconds={startPositionSeconds}
      currentUserId={session.jellyfinUserId}
      introWindow={introWindow}
      previousEpisodeId={previousEpisodeId}
      nextEpisodeId={nextEpisodeId}
    />
  );
}
