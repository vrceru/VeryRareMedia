// Integration point for VeryRareBot — VeryRareBot owns request triage,
// approval, and download automation entirely. This module's only job is
// handing it a well-formed event over a webhook; it never implements any of
// that workflow itself.
//
// Expected webhook contract (confirm against VeryRareBot's actual endpoint
// before going live — this is the shape this app sends, not a spec VeryRareBot
// has committed to):
//   POST {VERYRAREBOT_WEBHOOK_URL}
//   Headers:
//     Content-Type: application/json
//     Authorization: Bearer {VERYRAREBOT_WEBHOOK_SECRET}   (sent only if set)
//   Body: MediaRequestEvent (below), as JSON.
//   A 2xx response is treated as "delivered". Anything else is surfaced to
//   the requester as a failure.

export interface MediaRequestEvent {
  title: string;
  mediaType: string;
  notes?: string;
  requestedBy: string;
  requestedAt: string;
}

export class VeryRareBotNotConfiguredError extends Error {
  constructor() {
    super("VeryRareBot webhook is not configured");
    this.name = "VeryRareBotNotConfiguredError";
  }
}

// Matches the 8s every other outbound call in this app uses. A member's
// request submission waits on this, so an unresponsive webhook would
// otherwise leave them staring at a spinner rather than a clear failure.
const REQUEST_TIMEOUT_MS = 8000;

export async function sendRequestToVeryRareBot(event: MediaRequestEvent): Promise<void> {
  const webhookUrl = process.env.VERYRAREBOT_WEBHOOK_URL;

  if (!webhookUrl) {
    throw new VeryRareBotNotConfiguredError();
  }

  const secret = process.env.VERYRAREBOT_WEBHOOK_SECRET;

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
    },
    body: JSON.stringify(event),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`VeryRareBot webhook responded with ${response.status}`);
  }
}
