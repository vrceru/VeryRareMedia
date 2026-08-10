// Caps how often a signed-in user can spin up a new Watch/Listen Together
// room. Unlike login's rateLimit.ts (which defends against brute-forcing
// someone else's account, so it's keyed by ip+username with escalating
// lockouts), this only needs to stop one already-authenticated account from
// growing the in-memory room store unbounded — a simple fixed window is
// enough. Pinned to globalThis for the same reason as every other in-memory
// store in this app (see src/lib/auth/session.ts).

const WINDOW_MS = 5 * 60 * 1000;
const MAX_ROOMS_PER_WINDOW = 10;

interface Bucket {
  count: number;
  windowStart: number;
}

const globalForPartyRateLimit = globalThis as unknown as {
  __vrmPartyCreateBuckets?: Map<string, Bucket>;
};

const buckets = globalForPartyRateLimit.__vrmPartyCreateBuckets ?? new Map<string, Bucket>();
globalForPartyRateLimit.__vrmPartyCreateBuckets = buckets;

export interface PartyRateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

export function checkPartyCreateRateLimit(jellyfinUserId: string): PartyRateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(jellyfinUserId);

  if (!bucket || now - bucket.windowStart > WINDOW_MS) {
    buckets.set(jellyfinUserId, { count: 1, windowStart: now });
    return { allowed: true };
  }

  if (bucket.count >= MAX_ROOMS_PER_WINDOW) {
    return { allowed: false, retryAfterSeconds: Math.ceil((bucket.windowStart + WINDOW_MS - now) / 1000) };
  }

  bucket.count += 1;
  return { allowed: true };
}
