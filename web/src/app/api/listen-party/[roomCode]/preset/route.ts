import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getHostSessionPreset } from "@/lib/listenParty/store";
import { saveListenPartyPreset } from "@/lib/listenParty/presets";
import { logServerError } from "@/lib/logger";

export const runtime = "nodejs";

export async function PUT(_request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();
  const { roomCode } = await params;
  const preset = getHostSessionPreset(roomCode, session.jellyfinUserId);
  if (!preset) return NextResponse.json({ error: "Only the host can save the session." }, { status: 403 });

  try {
    if (!await saveListenPartyPreset(session.jellyfinUserId, preset)) {
      return NextResponse.json({ error: "You can save up to 30 sessions." }, { status: 409 });
    }
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    logServerError("Save session", error);
    return NextResponse.json({ error: "Couldn’t save the session." }, { status: 500 });
  }
}
