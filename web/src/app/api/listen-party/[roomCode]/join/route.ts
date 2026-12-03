import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { joinRoom } from "@/lib/listenParty/store";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { roomCode } = await params;
  const room = joinRoom(roomCode, {
    jellyfinUserId: session.jellyfinUserId,
    jellyfinUsername: session.jellyfinUsername,
  });

  if (!room) {
    return NextResponse.json({ error: "That music session doesn't exist anymore." }, { status: 404 });
  }

  return NextResponse.json({ room });
}
