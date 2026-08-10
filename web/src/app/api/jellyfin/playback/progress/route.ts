import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { reportPlayback, type PlaybackEvent } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";

const EVENTS: PlaybackEvent[] = ["start", "progress", "stop"];

interface ProgressBody {
  itemId?: unknown;
  event?: unknown;
  positionTicks?: unknown;
  isPaused?: unknown;
}

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => ({}))) as ProgressBody;
  const event = EVENTS.find((candidate) => candidate === body.event);

  if (typeof body.itemId !== "string" || !event || typeof body.positionTicks !== "number") {
    return NextResponse.json({ error: "Invalid playback report" }, { status: 400 });
  }

  try {
    await reportPlayback(
      session.jellyfinAccessToken,
      event,
      body.itemId,
      body.positionTicks,
      body.isPaused === true
    );

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jellyfinErrorResponse("playback progress", error);
  }
}
