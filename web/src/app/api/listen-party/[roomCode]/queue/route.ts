import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getRoomControlAccess, setQueue } from "@/lib/listenParty/store";
import type { ListenPartyTrack } from "@/lib/listenParty/types";

export const runtime = "nodejs";

function isTrack(value: unknown): value is ListenPartyTrack {
  return (
    !!value &&
    typeof value === "object" &&
    typeof (value as { id?: unknown }).id === "string" &&
    typeof (value as { title?: unknown }).title === "string"
  );
}

export async function POST(request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => null)) as
    | { queue?: unknown; queueIndex?: unknown }
    | null;

  const queue = Array.isArray(body?.queue) ? body.queue.filter(isTrack) : [];
  const rawIndex = body?.queueIndex;

  if (queue.length === 0) {
    return NextResponse.json({ error: "A non-empty queue is required" }, { status: 400 });
  }

  // Must be a real integer — `typeof NaN === "number"`, and NaN survives the
  // store's Math.min/Math.max clamping to become the room's live index.
  if (rawIndex !== undefined && !Number.isInteger(rawIndex)) {
    return NextResponse.json({ error: "queueIndex must be an integer" }, { status: 400 });
  }

  const queueIndex = typeof rawIndex === "number" ? rawIndex : 0;

  const { roomCode } = await params;
  if (getRoomControlAccess(roomCode, session.jellyfinUserId) === "restricted") {
    return NextResponse.json({ error: "Only the current host can change the queue." }, { status: 403 });
  }
  const result = setQueue(roomCode, session.jellyfinUserId, queue, queueIndex);

  if (!result) {
    return NextResponse.json({ error: "Couldn't change the track." }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
