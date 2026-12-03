import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { listListenPartyPresets } from "@/lib/listenParty/presets";
import { logServerError } from "@/lib/logger";

export const runtime = "nodejs";

export async function GET() {
  const session = await requireSession();
  if (!session) return unauthorized();
  try {
    const presets = await listListenPartyPresets(session.jellyfinUserId);
    return NextResponse.json({ presets }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    logServerError("List saved sessions", error);
    return NextResponse.json({ error: "Couldn’t load saved sessions." }, { status: 500 });
  }
}
