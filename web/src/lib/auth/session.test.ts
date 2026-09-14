import { describe, expect, it, vi, afterEach } from "vitest";
import {
  createSession,
  destroySession,
  getSession,
  sweepExpiredSessions,
  SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/session";

function newSessionData(name = "alice") {
  return {
    jellyfinUserId: `${name}-id`,
    jellyfinUsername: name,
    jellyfinAccessToken: "token",
    jellyfinServerId: "server",
    isAdmin: false,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("createSession / getSession", () => {
  it("round-trips a session by id", () => {
    const id = createSession(newSessionData());
    expect(getSession(id)?.jellyfinUsername).toBe("alice");
  });

  it("issues a distinct id per session", () => {
    expect(createSession(newSessionData())).not.toBe(createSession(newSessionData()));
  });

  it("returns undefined for an unknown or missing id", () => {
    expect(getSession("nope")).toBeUndefined();
    expect(getSession(undefined)).toBeUndefined();
  });

  it("refuses an expired session and drops it", () => {
    vi.useFakeTimers();
    const id = createSession(newSessionData());

    vi.advanceTimersByTime((SESSION_MAX_AGE_SECONDS + 1) * 1000);
    expect(getSession(id)).toBeUndefined();
  });
});

describe("destroySession", () => {
  it("removes the session", () => {
    const id = createSession(newSessionData());
    destroySession(id);
    expect(getSession(id)).toBeUndefined();
  });

  it("is a harmless no-op for a missing id", () => {
    expect(() => destroySession(undefined)).not.toThrow();
  });
});

describe("sweepExpiredSessions", () => {
  it("leaves live sessions alone", () => {
    const id = createSession(newSessionData());

    expect(sweepExpiredSessions(Date.now())).toBe(0);
    expect(getSession(id)).toBeDefined();
  });

  // Expiry is otherwise only enforced on a lookup of that exact id, so a
  // session nobody ever revisits would sit in the Map forever.
  it("reclaims expired sessions that were never looked up again", () => {
    createSession(newSessionData("bob"));

    const wellPastExpiry = Date.now() + (SESSION_MAX_AGE_SECONDS + 60) * 1000;
    expect(sweepExpiredSessions(wellPastExpiry)).toBeGreaterThan(0);
  });
});
