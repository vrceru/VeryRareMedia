import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { createPlaylist, getItems } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";

export async function GET() {
  const session = await requireSession();
  if (!session) return unauthorized();

  try {
    // Playlists aren't scoped to the music library specifically — Jellyfin
    // stores them as their own top-level item type regardless of content.
    const { items } = await getItems(session.jellyfinUserId, session.jellyfinAccessToken, {
      includeItemTypes: "Playlist",
      limit: 20,
      sortBy: "DateCreated",
      sortOrder: "Descending",
    });

    return NextResponse.json({
      playlists: items.map((item) => ({
        id: item.Id,
        title: item.Name,
        trackCount: item.RecursiveItemCount,
      })),
    });
  } catch (error) {
    return jellyfinErrorResponse("GET /api/jellyfin/music/playlists", error);
  }
}

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => null)) as { name?: string } | null;
  const name = body?.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "Playlist name is required" }, { status: 400 });
  }

  try {
    const id = await createPlaylist(session.jellyfinUserId, session.jellyfinAccessToken, name);
    return NextResponse.json({ id });
  } catch (error) {
    return jellyfinErrorResponse("POST /api/jellyfin/music/playlists", error);
  }
}
