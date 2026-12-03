import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { checkPartyCreateRateLimit } from "@/lib/auth/partyRateLimit";
import { createRoom } from "@/lib/listenParty/store";
import { DEFAULT_LISTEN_PARTY_SETTINGS, parseListenPartySettings } from "@/lib/listenParty/settings";
import { getListenPartyPreset } from "@/lib/listenParty/presets";
import { logServerError } from "@/lib/logger";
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
    | { queue?: unknown; queueIndex?: unknown; settings?: unknown; presetId?: unknown }
    | null;
  if (body?.presetId !== undefined) {
    if (typeof body.presetId !== "string") {
      return NextResponse.json({ error: "Invalid saved session ID." }, { status: 400 });
    }
    try {
      const preset = await getListenPartyPreset(session.jellyfinUserId, body.presetId);
      if (!preset) return NextResponse.json({ error: "Saved session not found." }, { status: 404 });
      const room = createRoom(preset.queue, preset.queueIndex, session.jellyfinUserId, preset.settings, preset.spectrum);
      return NextResponse.json({ roomCode: room.roomCode }, { status: 201 });
    } catch (error) {
      logServerError("Open saved session", error);
      return NextResponse.json({ error: "Couldn’t open the saved session." }, { status: 500 });
    }
  }

  const queue = Array.isArray(body?.queue) ? body.queue.filter(isTrack) : [];
  const rawIndex = body?.queueIndex;
  const settings = body?.settings === undefined ? DEFAULT_LISTEN_PARTY_SETTINGS : parseListenPartySettings(body.settings);
  if (!settings) return NextResponse.json({ error: "Invalid session settings." }, { status: 400 });

  if (queue.length === 0) {
    return NextResponse.json({ error: "A non-empty queue is required" }, { status: 400 });
  }

  // Must be a real integer — `typeof NaN === "number"`, and NaN survives the
  // store's Math.min/Math.max clamping to become the room's live index.
  if (rawIndex !== undefined && !Number.isInteger(rawIndex)) {
    return NextResponse.json({ error: "queueIndex must be an integer" }, { status: 400 });
  }

  const queueIndex = typeof rawIndex === "number" ? rawIndex : 0;

  const room = createRoom(queue, queueIndex, session.jellyfinUserId, settings);
  return NextResponse.json({ roomCode: room.roomCode }, { status: 201 });
}
