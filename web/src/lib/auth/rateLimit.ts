// In-memory brute-force protection. Two independent limits apply to every
// login attempt: a strict per-account limit (keyed by IP + username) and a
// looser per-IP limit (catches an attacker trying many different usernames
// from one address). Both use exponential-backoff lockouts.

interface Bucket {
  count: number;
  windowStart: number;
  lockedUntil: number;
  lockoutStrikes: number;
  lastSeenAt: number;
}

interface LimitConfig {
  windowMs: number;
  maxAttempts: number;
  baseLockoutMs: number;
  maxLockoutMs: number;
}

const PER_ACCOUNT: LimitConfig = {
  windowMs: 15 * 60 * 1000,
  maxAttempts: 5,
  baseLockoutMs: 60 * 1000,
  maxLockoutMs: 30 * 60 * 1000,
};

const PER_IP: LimitConfig = {
  windowMs: 15 * 60 * 1000,
  maxAttempts: 20,
  baseLockoutMs: 60 * 1000,
  maxLockoutMs: 30 * 60 * 1000,
};

// Pinned to globalThis for the same reason as the session store (see
// src/lib/auth/session.ts) — Next.js dev can load this module more than
// once, and these Maps need to be the same object every time.
const globalForRateLimit = globalThis as unknown as {
  __vrmAccountBuckets?: Map<string, Bucket>;
  __vrmIpBuckets?: Map<string, Bucket>;
};

const accountBuckets = globalForRateLimit.__vrmAccountBuckets ?? new Map<string, Bucket>();
globalForRateLimit.__vrmAccountBuckets = accountBuckets;

const ipBuckets = globalForRateLimit.__vrmIpBuckets ?? new Map<string, Bucket>();
globalForRateLimit.__vrmIpBuckets = ipBuckets;

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

function check(store: Map<string, Bucket>, key: string): RateLimitResult {
  const bucket = store.get(key);
  if (!bucket) return { allowed: true };

  const now = Date.now();
  if (bucket.lockedUntil > now) {
    return { allowed: false, retryAfterSeconds: Math.ceil((bucket.lockedUntil - now) / 1000) };
  }

  return { allowed: true };
}

function recordFailure(store: Map<string, Bucket>, key: string, config: LimitConfig): void {
  const now = Date.now();
  const bucket = store.get(key) ?? {
    count: 0,
    windowStart: now,
    lockedUntil: 0,
    lockoutStrikes: 0,
    lastSeenAt: now,
  };

  bucket.lastSeenAt = now;

  if (now - bucket.windowStart > config.windowMs) {
    bucket.count = 0;
    bucket.windowStart = now;
  }

  bucket.count += 1;

  if (bucket.count >= config.maxAttempts) {
    const lockoutMs = Math.min(config.baseLockoutMs * 2 ** bucket.lockoutStrikes, config.maxLockoutMs);
    bucket.lockedUntil = now + lockoutMs;
    bucket.lockoutStrikes += 1;
    bucket.count = 0;
    bucket.windowStart = now;
  }

  store.set(key, bucket);
}

export function checkLoginRateLimit(ip: string, username: string): RateLimitResult {
  const accountResult = check(accountBuckets, `${ip}:${username.toLowerCase()}`);
  if (!accountResult.allowed) return accountResult;

  return check(ipBuckets, ip);
}

export function recordFailedLogin(ip: string, username: string): void {
  recordFailure(accountBuckets, `${ip}:${username.toLowerCase()}`, PER_ACCOUNT);
  recordFailure(ipBuckets, ip, PER_IP);
}

export function clearLoginRateLimit(ip: string, username: string): void {
  accountBuckets.delete(`${ip}:${username.toLowerCase()}`);
  // Intentionally leave the per-IP bucket alone — a successful login for one
  // account shouldn't reset the throttle protecting every other account on
  // that same IP.
}

// Without this, these Maps only ever grow: nothing is removed except a single
// account bucket on successful login. Every distinct IP that ever fails a
// login leaves an entry behind forever, and the IP is attacker-chosen — so an
// internet-facing deployment hands anyone an unbounded allocation primitive.
// Same backstop-sweeper shape as the watch/listen party stores.
//
// A bucket is only dropped once it can no longer affect a decision: not
// currently locking anyone out, and untouched for longer than a full window
// plus the longest possible lockout — so an attacker can't cheaply reset
// their own escalating backoff by idling.
const BUCKET_IDLE_TTL_MS = Math.max(
  PER_ACCOUNT.windowMs + PER_ACCOUNT.maxLockoutMs,
  PER_IP.windowMs + PER_IP.maxLockoutMs
);
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

export function sweepRateLimitBuckets(now = Date.now()): number {
  let removed = 0;

  for (const store of [accountBuckets, ipBuckets]) {
    for (const [key, bucket] of store) {
      if (bucket.lockedUntil > now) continue;
      if (now - bucket.lastSeenAt <= BUCKET_IDLE_TTL_MS) continue;

      store.delete(key);
      removed += 1;
    }
  }

  return removed;
}

const globalForSweep = globalThis as unknown as { __vrmRateLimitSweepStarted?: boolean };

if (!globalForSweep.__vrmRateLimitSweepStarted) {
  globalForSweep.__vrmRateLimitSweepStarted = true;
  // unref so a periodic sweep never by itself keeps the process alive.
  setInterval(() => sweepRateLimitBuckets(), SWEEP_INTERVAL_MS).unref?.();
}
