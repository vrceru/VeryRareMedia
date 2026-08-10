import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getMusicLibrary, getGenres } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";

export async function GET() {
  const session = await requireSession();
  if (!session) return unauthorized();

  try {
    const musicLibrary = await getMusicLibrary(
      session.jellyfinUserId,
      session.jellyfinAccessToken
    );

    if (!musicLibrary) {
      return NextResponse.json({ genres: [] });
    }

    const items = await getGenres(session.jellyfinUserId, session.jellyfinAccessToken, musicLibrary.Id);

    return NextResponse.json({
      genres: items.map((item) => ({ id: item.Id, name: item.Name })),
    });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/genres", error);
  }
}
