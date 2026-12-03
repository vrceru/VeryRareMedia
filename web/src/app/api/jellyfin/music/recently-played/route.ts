import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getMusicLibrary, getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapTrack } from "@/lib/jellyfin/musicMappers";

const RECENT_TRACK_LIMIT = 16;
const REDISCOVER_TRACK_LIMIT = 8;

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  try {
    const rediscover = request.nextUrl.searchParams.get("view") === "rediscover";
    const musicLibrary = await getMusicLibrary(
      session.jellyfinUserId,
      session.jellyfinAccessToken
    );

    if (!musicLibrary) {
      return NextResponse.json({ tracks: [] });
    }

    const { items } = await getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
      parentId: musicLibrary.Id,
      includeItemTypes: "Audio",
      filters: "IsPlayed",
      sortBy: "DatePlayed",
      sortOrder: "Descending",
      startIndex: rediscover ? RECENT_TRACK_LIMIT : undefined,
      limit: rediscover ? REDISCOVER_TRACK_LIMIT : RECENT_TRACK_LIMIT,
    });

    return NextResponse.json({ tracks: items.map(mapTrack) });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/recently-played", error);
  }
}
