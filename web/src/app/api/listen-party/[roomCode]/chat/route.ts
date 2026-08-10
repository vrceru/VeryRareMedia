import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { addChatMessage } from "@/lib/listenParty/store";

export const runtime = "nodejs";

const MAX_CHAT_LENGTH = 500;

export async function POST(request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, MAX_CHAT_LENGTH) : "";

  if (!message) {
    return NextResponse.json({ error: "A message is required" }, { status: 400 });
  }

  const { roomCode } = await params;
  const chatMessage = addChatMessage(
    roomCode,
    { jellyfinUserId: session.jellyfinUserId, jellyfinUsername: session.jellyfinUsername },
    message
  );

  if (!chatMessage) {
    return NextResponse.json({ error: "Couldn't send that message." }, { status: 404 });
  }

  return NextResponse.json(chatMessage, { status: 201 });
}
