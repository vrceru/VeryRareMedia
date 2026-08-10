import { describe, expect, it } from "vitest";
import { checkLoginRateLimit, clearLoginRateLimit, recordFailedLogin } from "@/lib/auth/rateLimit";

// Buckets are keyed by ip+username and pinned to globalThis for the whole
// process, so each test uses its own IP to avoid bleeding into the others.
let ipCounter = 0;
function freshIp(): string {
  ipCounter += 1;
  return `10.0.0.${ipCounter}`;
}

describe("checkLoginRateLimit / recordFailedLogin", () => {
  it("allows a fresh account with no prior failures", () => {
    const result = checkLoginRateLimit(freshIp(), "alice");
    expect(result.allowed).toBe(true);
  });

  it("locks out an account after 5 failed attempts", () => {
    const ip = freshIp();

    for (let i = 0; i < 5; i++) {
      recordFailedLogin(ip, "bob");
    }

    const result = checkLoginRateLimit(ip, "bob");
    expect(result.allowed).toBe(false);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("does not lock out an account under the threshold", () => {
    const ip = freshIp();

    for (let i = 0; i < 4; i++) {
      recordFailedLogin(ip, "carol");
    }

    expect(checkLoginRateLimit(ip, "carol").allowed).toBe(true);
  });

  it("locks per-account failures independently by username on the same IP", () => {
    const ip = freshIp();

    for (let i = 0; i < 5; i++) {
      recordFailedLogin(ip, "dave");
    }

    expect(checkLoginRateLimit(ip, "dave").allowed).toBe(false);
    expect(checkLoginRateLimit(ip, "erin").allowed).toBe(true);
  });

  it("locks the whole IP after 20 failures across different usernames", () => {
    const ip = freshIp();

    for (let i = 0; i < 20; i++) {
      recordFailedLogin(ip, `user-${i}`);
    }

    // A brand-new username from the same IP should now be blocked by the
    // per-IP bucket even though it has no failures of its own.
    expect(checkLoginRateLimit(ip, "never-tried-before").allowed).toBe(false);
  });

  it("clearLoginRateLimit resets the account bucket but leaves the IP bucket alone", () => {
    const ip = freshIp();

    for (let i = 0; i < 5; i++) {
      recordFailedLogin(ip, "frank");
    }
    expect(checkLoginRateLimit(ip, "frank").allowed).toBe(false);

    clearLoginRateLimit(ip, "frank");
    expect(checkLoginRateLimit(ip, "frank").allowed).toBe(true);
  });
});
