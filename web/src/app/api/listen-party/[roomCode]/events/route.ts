import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getRoomSnapshot, subscribeToRoom } from "@/lib/listenParty/store";
import type { ListenPartyEvent } from "@/lib/listenParty/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HEARTBEAT_INTERVAL_MS = 20_000;
const encoder = new TextEncoder();

function format(event: ListenPartyEvent): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(event)}\n\n`);
}

export async function GET(_request: Request, { params }: { params: Promise<{ roomCode: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { roomCode } = await params;
  if (!getRoomSnapshot(roomCode)) {
    return new Response("Room not found", { status: 404 });
  }

  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let unsubscribe: (() => void) | null = null;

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
      send({ type: "state", room: snapshot });

      const subscription = subscribeToRoom(
        roomCode,
        { jellyfinUserId: session.jellyfinUserId, jellyfinUsername: session.jellyfinUsername },
        send
      );
      unsubscribe = subscription?.unsubscribe ?? null;

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          if (heartbeat) clearInterval(heartbeat);
        }
      }, HEARTBEAT_INTERVAL_MS);
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      unsubscribe?.();
    },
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
