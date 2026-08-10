import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getLocalTrailers } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ itemId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { itemId } = await params;

  try {
    const trailers = await getLocalTrailers(session.jellyfinUserId, session.jellyfinAccessToken, itemId);
    return NextResponse.json({ trailerId: trailers[0]?.Id ?? null });
  } catch (error) {
    return jellyfinErrorResponse(`GET /api/jellyfin/items/${itemId}/trailer`, error);
  }
}
