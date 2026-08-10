import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getMusicLibrary, getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapTrack } from "@/lib/jellyfin/musicMappers";

export async function GET() {
  const session = await requireSession();
  if (!session) return unauthorized();

  try {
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
      limit: 16,
    });

    return NextResponse.json({ tracks: items.map(mapTrack) });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/recently-played", error);
  }
}
