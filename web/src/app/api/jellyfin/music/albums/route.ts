import { decadeYears, musicPageParams } from "@/lib/musicBrowse";
import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getMusicLibrary, getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapAlbum } from "@/lib/jellyfin/musicMappers";

// "added" = newest additions to the library (DateCreated). "new" = newest
// releases by their actual release date (PremiereDate). "popular" = highest
// community rating — the only honest stand-in for popularity Jellyfin exposes
// without aggregating real play counts. "alpha" = full-library browsing order.
const SORT_OPTIONS = {
  added: { sortBy: "DateCreated", sortOrder: "Descending" as const },
  new: { sortBy: "PremiereDate", sortOrder: "Descending" as const },
  popular: { sortBy: "CommunityRating", sortOrder: "Descending" as const },
  oldest: { sortBy: "PremiereDate", sortOrder: "Ascending" as const },
  alpha: { sortBy: "SortName", sortOrder: "Ascending" as const },
};

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const sortParam = request.nextUrl.searchParams.get("sort");
  const sort = sortParam && Object.hasOwn(SORT_OPTIONS, sortParam) ? (sortParam as keyof typeof SORT_OPTIONS) : "added";
  const page = musicPageParams(request.nextUrl.searchParams, 40);

  try {
    const musicLibrary = await getMusicLibrary(
      session.jellyfinUserId,
      session.jellyfinAccessToken
    );

    if (!musicLibrary) {
      return NextResponse.json({ albums: [], totalCount: 0 });
    }

    const { items, totalCount } = await getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
      parentId: musicLibrary.Id,
      includeItemTypes: "MusicAlbum",
      ...page,
      years: decadeYears(request.nextUrl.searchParams.get("decade")),
      genreIds: request.nextUrl.searchParams.get("genreId") ?? undefined,
      ...SORT_OPTIONS[sort],
      sortOrder: sort === "alpha" ? page.sortOrder : SORT_OPTIONS[sort].sortOrder,
    });

    return NextResponse.json({ totalCount, albums: items.map(mapAlbum) });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/albums", error);
  }
}
