import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { logServerError } from "@/lib/logger";
import {
  sendRequestToVeryRareBot,
  VeryRareBotNotConfiguredError,
  type MediaRequestEvent,
} from "@/lib/requests/veryRareBot";

const MEDIA_TYPES = ["Movie", "Series", "Anime", "Music", "Other"] as const;

interface RequestBody {
  title?: unknown;
  mediaType?: unknown;
  notes?: unknown;
}

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => ({}))) as RequestBody;

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (!title) {
    return NextResponse.json({ error: "A title is required" }, { status: 400 });
  }

  const mediaType = MEDIA_TYPES.find((type) => type === body.mediaType);
  if (!mediaType) {
    return NextResponse.json({ error: "Invalid media type" }, { status: 400 });
  }

  const event: MediaRequestEvent = {
    title,
    mediaType,
    notes: typeof body.notes === "string" && body.notes.trim() ? body.notes.trim() : undefined,
    requestedBy: session.jellyfinUsername,
    requestedAt: new Date().toISOString(),
  };

  try {
    await sendRequestToVeryRareBot(event);
    return NextResponse.json({ status: "sent" }, { status: 202 });
  } catch (error) {
    if (error instanceof VeryRareBotNotConfiguredError) {
      // Not a failure the requester caused — log it so the request isn't
      // silently lost, and tell them plainly that delivery isn't wired up yet.
      logServerError("requests: VeryRareBot not configured", new Error(JSON.stringify(event)));
      return NextResponse.json({ status: "not_configured" }, { status: 202 });
    }

    logServerError("requests: forward to VeryRareBot", error);
    return NextResponse.json(
      { error: "Couldn't reach VeryRareBot. Try again shortly." },
      { status: 502 }
    );
  }
}
