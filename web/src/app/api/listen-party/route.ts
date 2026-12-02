import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { checkPartyCreateRateLimit } from "@/lib/auth/partyRateLimit";
import { createRoom } from "@/lib/listenParty/store";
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

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const rateLimit = checkPartyCreateRateLimit(session.jellyfinUserId);
  if (!rateLimit.allowed) {
    const response = NextResponse.json(
      { error: "Too many listen parties started recently. Try again later." },
      { status: 429 }
    );
    if (rateLimit.retryAfterSeconds) {
      response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
    }
    return response;
  }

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

  const room = createRoom(queue, queueIndex, session.jellyfinUserId);
  return NextResponse.json({ roomCode: room.roomCode }, { status: 201 });
}
