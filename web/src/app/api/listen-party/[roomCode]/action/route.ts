import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { applyPlaybackAction, getRoomControlAccess } from "@/lib/listenParty/store";
import type { ListenPartyActionType } from "@/lib/listenParty/types";

export const runtime = "nodejs";

const ACTION_TYPES: ListenPartyActionType[] = ["play", "pause", "seek"];

export async function POST(request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => null)) as
    | { type?: unknown; positionSeconds?: unknown }
    | null;

  const type = body?.type;
  const positionSeconds = body?.positionSeconds;

  if (
    typeof type !== "string" ||
    !ACTION_TYPES.includes(type as ListenPartyActionType) ||
    typeof positionSeconds !== "number" ||
    !Number.isFinite(positionSeconds) ||
    positionSeconds < 0
  ) {
    return NextResponse.json({ error: "A valid action type and positionSeconds are required" }, { status: 400 });
  }

  const { roomCode } = await params;
  if (getRoomControlAccess(roomCode, session.jellyfinUserId) === "restricted") {
    return NextResponse.json({ error: "Only the current host controls playback." }, { status: 403 });
  }
  const state = applyPlaybackAction(roomCode, session.jellyfinUserId, {
    type: type as ListenPartyActionType,
    positionSeconds,
  });

  if (!state) {
    return NextResponse.json({ error: "Couldn't apply that action." }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
