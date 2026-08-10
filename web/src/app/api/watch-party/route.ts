import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { checkPartyCreateRateLimit } from "@/lib/auth/partyRateLimit";
import { createRoom, listActiveRooms } from "@/lib/watchParty/store";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireSession();
  if (!session) return unauthorized();

  return NextResponse.json({ rooms: listActiveRooms() });
}

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const rateLimit = checkPartyCreateRateLimit(session.jellyfinUserId);
  if (!rateLimit.allowed) {
    const response = NextResponse.json(
      { error: "Too many watch parties started recently. Try again later." },
      { status: 429 }
    );
    if (rateLimit.retryAfterSeconds) {
      response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
    }
    return response;
  }

  const body = (await request.json().catch(() => null)) as { itemId?: unknown } | null;
  const itemId = typeof body?.itemId === "string" ? body.itemId.trim() : "";
  if (!itemId) {
    return NextResponse.json({ error: "An itemId is required" }, { status: 400 });
  }

  const room = createRoom(itemId);
  return NextResponse.json({ roomCode: room.roomCode }, { status: 201 });
}
