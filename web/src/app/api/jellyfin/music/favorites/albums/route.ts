import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getFavoriteItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";
import { mapAlbum } from "@/lib/jellyfin/musicMappers";

export async function GET() {
  const session = await requireSession();
  if (!session) return unauthorized();

  try {
    const items = await getFavoriteItems(
      session.jellyfinUserId,
      session.jellyfinAccessToken,
      "MusicAlbum"
    );

    return NextResponse.json({ albums: items.map(mapAlbum) });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/favorites/albums", error);
  }
}
