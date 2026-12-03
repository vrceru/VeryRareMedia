import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { parseListenPartySettings } from "@/lib/listenParty/settings";
import { setRoomSettings } from "@/lib/listenParty/store";

export const runtime = "nodejs";

export async function PUT(request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const input: unknown = await request.json().catch(() => null);
  const settings = parseListenPartySettings(input);
  if (!settings) return NextResponse.json({ error: "Invalid session settings." }, { status: 400 });

  const { roomCode } = await params;
  if (!setRoomSettings(roomCode, session.jellyfinUserId, settings)) {
    return NextResponse.json({ error: "Only the current host can edit session settings." }, { status: 403 });
  }
  return new NextResponse(null, { status: 204 });
}
