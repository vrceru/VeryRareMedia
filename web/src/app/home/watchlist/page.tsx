import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { getFavoriteItems, JellyfinUnreachableError } from "@/lib/jellyfin/client";
import { mapItem } from "@/lib/jellyfin/mappers";
import MediaCard from "@/components/media/browse/MediaCard";

export default async function WatchlistPage() {
  const cookieStore = await cookies();
  const session = getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!session) {
    redirect("/signin");
  }

  let items: ReturnType<typeof mapItem>[] = [];
  let errorMessage: string | null = null;

  try {
    const result = await getFavoriteItems(session.jellyfinUserId, session.jellyfinAccessToken);
    items = result.map(mapItem);
  } catch (error) {
    errorMessage =
      error instanceof JellyfinUnreachableError
        ? "Couldn't reach the media server."
        : "Couldn't load your watchlist.";
  }

  return (
    <>
      <h1 className="mb-8 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
        Watchlist
      </h1>

      {errorMessage && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {errorMessage}
        </div>
      )}

      {!errorMessage && items.length === 0 ? (
        <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-white/10 text-white/40">
          Nothing on your watchlist yet — tap + Watchlist on a title to add it.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {items.map((item) => (
            <MediaCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </>
  );
}
