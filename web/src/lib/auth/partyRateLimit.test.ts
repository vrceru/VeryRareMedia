import { describe, expect, it } from "vitest";
import { checkPartyCreateRateLimit } from "@/lib/auth/partyRateLimit";

let counter = 0;
function freshUserId(): string {
  counter += 1;
  return `user-${counter}`;
}

describe("checkPartyCreateRateLimit", () => {
  it("allows the first room a user creates", () => {
    expect(checkPartyCreateRateLimit(freshUserId()).allowed).toBe(true);
  });

  it("allows up to 10 rooms in the window, then blocks the 11th", () => {
    const userId = freshUserId();

    for (let i = 0; i < 10; i++) {
      expect(checkPartyCreateRateLimit(userId).allowed).toBe(true);
    }

    const eleventh = checkPartyCreateRateLimit(userId);
    expect(eleventh.allowed).toBe(false);
    expect(eleventh.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("tracks separate users independently", () => {
    const a = freshUserId();
    const b = freshUserId();

    for (let i = 0; i < 10; i++) {
      checkPartyCreateRateLimit(a);
    }

    expect(checkPartyCreateRateLimit(a).allowed).toBe(false);
    expect(checkPartyCreateRateLimit(b).allowed).toBe(true);
  });
});
