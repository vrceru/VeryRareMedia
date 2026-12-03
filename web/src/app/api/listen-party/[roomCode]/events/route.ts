import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getRoomSnapshot, isRoomParticipant, subscribeToRoom } from "@/lib/listenParty/store";
import type { ListenPartyEvent } from "@/lib/listenParty/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEARTBEAT_INTERVAL_MS = 20_000;
const encoder = new TextEncoder();

function format(event: ListenPartyEvent): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}

export async function GET(request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { roomCode } = await params;
  if (!getRoomSnapshot(roomCode)) {
    return new Response("Room not found", { status: 404 });
  }
  if (!isRoomParticipant(roomCode, session.jellyfinUserId)) {
    return new Response("Join the session first", { status: 403 });
  }

  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let unsubscribe: (() => void) | null = null;
  function cleanup() {
    if (heartbeat) clearInterval(heartbeat);
    unsubscribe?.();
    unsubscribe = null;
    request.signal.removeEventListener("abort", cleanup);
  }

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: ListenPartyEvent) => {
        try {
          controller.enqueue(format(event));
        } catch {
          // Client already gone — the interval/subscription cleanup below
          // (via cancel()) will catch up shortly.
        }
      };

      const snapshot = getRoomSnapshot(roomCode);
      if (!snapshot) {
        controller.close();
        return;
      }
      const subscription = subscribeToRoom(
        roomCode,
        { jellyfinUserId: session.jellyfinUserId, jellyfinUsername: session.jellyfinUsername },
        send
      );
      if (!subscription) {
        controller.close();
        return;
      }
      unsubscribe = subscription.unsubscribe;
      send({ type: "state", room: snapshot });

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          if (heartbeat) clearInterval(heartbeat);
        }
      }, HEARTBEAT_INTERVAL_MS);
      request.signal.addEventListener("abort", cleanup, { once: true });
      if (request.signal.aborted) cleanup();
    },
    cancel: cleanup,
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
