import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { destroySession, getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { endSession } from "@/lib/jellyfin/client";

export async function POST() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const session = getSession(sessionId);

  destroySession(sessionId);
  cookieStore.delete(SESSION_COOKIE_NAME);

  if (session) {
    await endSession(session.jellyfinAccessToken);
  }

  return NextResponse.json({ ok: true });
}
