import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getArtists } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapArtist } from "@/lib/jellyfin/musicMappers";

// Artists live behind Jellyfin's dedicated /Artists controller — the generic
// /Items?Filters=IsFavorite&IncludeItemTypes=MusicArtist path (what
// getFavoriteItems uses for albums/tracks) silently returns nothing for
// artists, the same root cause already documented for the main artist
// listing (see HANDOFF.md). Confirmed via live follow/unfollow against the
// real server: the generic path returned an empty list right after a
// successful 204 follow; this one reflects it immediately.
export async function GET() {
  const session = await requireSession();
  if (!session) return unauthorized();

  try {
    const { items } = await getArtists(session.jellyfinUserId, session.jellyfinAccessToken, {
      filters: "IsFavorite",
      limit: 300,
    });

    return NextResponse.json({ artists: items.map(mapArtist) });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/favorites/artists", error);
  }
}
