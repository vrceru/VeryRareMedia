import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { closeLiveStream } from "@/lib/jellyfin/client";
import { jellyfinErrorResponse } from "@/lib/jellyfin/routeErrors";

interface CloseBody {
  liveStreamId?: unknown;
}

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => ({}))) as CloseBody;

  if (typeof body.liveStreamId !== "string") {
    return NextResponse.json({ error: "Invalid live stream close request" }, { status: 400 });
  }

  try {
    await closeLiveStream(session.jellyfinAccessToken, body.liveStreamId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return jellyfinErrorResponse("playback close", error);
  }
}
