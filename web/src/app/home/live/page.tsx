import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import TvGuide from "@/components/media/browse/TvGuide";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getLiveTvChannels, JellyfinUnreachableError } from "@/lib/jellyfin/client";
import { mapLiveChannel, dedupeChannelsByName, type LiveChannel } from "@/lib/jellyfin/liveTvMappers";

export default async function LiveGuidePage() {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  let channels: LiveChannel[] = [];
  let errorMessage: string | null = null;

  try {
    const items = await getLiveTvChannels(session.jellyfinUserId, session.jellyfinAccessToken);
    channels = dedupeChannelsByName(items.map(mapLiveChannel));
  } catch (error) {
    errorMessage =
      error instanceof JellyfinUnreachableError
        ? "Couldn't reach your media server. Check it's online."
        : "Couldn't load live channels.";
  }

  return <TvGuide channels={channels} errorMessage={errorMessage} />;
}
