import { randomBytes } from "crypto";

// In-memory session store. Sessions live only in this Node process' memory —
// restarting the server signs everyone out. No password is ever stored here,
// only the Jellyfin access token issued after Jellyfin itself verified the
// credentials. Appropriate for a single-instance self-hosted deployment; a
// multi-instance deployment would need a shared store (e.g. Redis) instead.

interface SessionRecord {
  jellyfinUserId: string;
  jellyfinUsername: string;
  jellyfinAccessToken: string;
  jellyfinServerId: string;
  isAdmin: boolean;
  expiresAt: number;
}

// The only subset of SessionRecord ever safe to pass from a Server Component
// into a Client Component — anything passed as a prop across that boundary
// is serialized into the payload sent to the browser, and jellyfinAccessToken
// must never end up there.
export interface PublicSessionInfo {
  jellyfinUserId: string;
  jellyfinUsername: string;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Next.js (particularly Turbopack in dev) can load this module as separate
// instances for Route Handlers vs. Server Components, so a plain
// module-level Map isn't guaranteed to be the same object across both. Pin
// it to globalThis so every instance of this module shares one store.
const globalForSessions = globalThis as unknown as {
  __vrmSessions?: Map<string, SessionRecord>;
};

const sessions = globalForSessions.__vrmSessions ?? new Map<string, SessionRecord>();
globalForSessions.__vrmSessions = sessions;

export const SESSION_COOKIE_NAME = "vrm_session";
export const SESSION_MAX_AGE_SECONDS = SESSION_TTL_MS / 1000;

export function createSession(data: Omit<SessionRecord, "expiresAt">): string {
  const sessionId = randomBytes(32).toString("hex");
  sessions.set(sessionId, { ...data, expiresAt: Date.now() + SESSION_TTL_MS });
  return sessionId;
}

export function getSession(sessionId: string | undefined): SessionRecord | undefined {
  if (!sessionId) return undefined;

  const record = sessions.get(sessionId);
  if (!record) return undefined;

  if (record.expiresAt < Date.now()) {
    sessions.delete(sessionId);
    return undefined;
  }

  return record;
}

export function destroySession(sessionId: string | undefined): void {
  if (sessionId) {
    sessions.delete(sessionId);
  }
}
