import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getRoomSnapshot } from "@/lib/watchParty/store";

export const runtime = "nodejs";

// Read-only lookup so a room code can be resolved to its title before
// navigating — joining itself only happens once the viewer actually lands on
// the watch page, same as the flow from the "Watch Together" button.
export async function GET(_request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { roomCode } = await params;
  const room = getRoomSnapshot(roomCode);

  if (!room) {
    return NextResponse.json({ error: "That video session doesn't exist anymore." }, { status: 404 });
  }

  return NextResponse.json({ itemId: room.itemId });
}
