import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { sharedSpectrumFrom } from "@/lib/audio/spectrum";
import { setRoomSpectrum } from "@/lib/listenParty/store";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();
  const body = await request.json().catch(() => null) as { settings?: unknown } | null;
  if (!body || (body.settings !== null && (typeof body.settings !== "object" || Array.isArray(body.settings)))) {
    return NextResponse.json({ error: "A Spectrum scene is required." }, { status: 400 });
  }
  const { roomCode } = await params;
  const settings = body.settings === null ? null : sharedSpectrumFrom(body.settings);
  if (!setRoomSpectrum(roomCode, session.jellyfinUserId, settings)) {
    return NextResponse.json({ error: "Only the room host can change its scene." }, { status: 403 });
  }
  return new NextResponse(null, { status: 204 });
}
