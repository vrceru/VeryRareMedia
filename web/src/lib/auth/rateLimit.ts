// In-memory brute-force protection. Two independent limits apply to every
// login attempt: a strict per-account limit (keyed by IP + username) and a
// looser per-IP limit (catches an attacker trying many different usernames
// from one address). Both use exponential-backoff lockouts.

interface Bucket {
  count: number;
  windowStart: number;
  lockedUntil: number;
  lockoutStrikes: number;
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
  const bucket = store.get(key) ?? { count: 0, windowStart: now, lockedUntil: 0, lockoutStrikes: 0 };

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
