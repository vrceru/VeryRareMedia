import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { leaveRoom } from "@/lib/listenParty/store";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { roomCode } = await params;
  leaveRoom(roomCode, session.jellyfinUserId);
  return new NextResponse(null, { status: 204 });
}
