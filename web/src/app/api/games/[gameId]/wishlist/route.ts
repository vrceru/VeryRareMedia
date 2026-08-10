import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getGameById } from "@/lib/games/scanner";
import { addToWishlist, removeFromWishlist } from "@/lib/games/wishlist";
import { logServerError } from "@/lib/logger";

export const runtime = "nodejs";

async function toggle(
  { params }: { params: Promise<{ gameId: string }> },
  wishlisted: boolean
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { gameId } = await params;
  const game = await getGameById(gameId);
  if (!game) return new NextResponse(null, { status: 404 });

  try {
    if (wishlisted) {
      await addToWishlist(session.jellyfinUserId, gameId);
    } else {
      await removeFromWishlist(session.jellyfinUserId, gameId);
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logServerError(`wishlist: ${gameId}`, error);
    return NextResponse.json({ error: "Could not update wishlist" }, { status: 500 });
  }
}

export async function POST(_request: Request, context: { params: Promise<{ gameId: string }> }) {
  return toggle(context, true);
}

export async function DELETE(_request: Request, context: { params: Promise<{ gameId: string }> }) {
  return toggle(context, false);
}
