import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { setFavorite } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";

async function toggle(
  request: Request,
  { params }: { params: Promise<{ itemId: string }> },
  isFavorite: boolean
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { itemId } = await params;

  try {
    await setFavorite(session.jellyfinUserId, session.jellyfinAccessToken, itemId, isFavorite);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jellyfinErrorResponse(`favorites: ${itemId}`, error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ itemId: string }> }) {
  return toggle(request, context, true);
}

export async function DELETE(request: Request, context: { params: Promise<{ itemId: string }> }) {
  return toggle(request, context, false);
}
