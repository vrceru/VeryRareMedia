import { describe, expect, it } from "vitest";
import { getClientIp } from "@/lib/auth/clientIp";

function requestWith(headers: Record<string, string>): Request {
  return new Request("https://veryraremedia.com/api/auth/login", { method: "POST", headers });
}

describe("getClientIp", () => {
  it("falls back to a sentinel when no proxy headers are present", () => {
    expect(getClientIp(requestWith({}))).toBe("unknown");
  });

  // nginx sets `X-Real-IP $remote_addr`, which *overwrites* anything the
  // client sent — so it's the one header in this deployment that actually
  // reflects the real TCP peer.
  it("prefers X-Real-IP, which the reverse proxy overwrites with the true peer", () => {
    const ip = getClientIp(requestWith({ "x-real-ip": "203.0.113.9" }));
    expect(ip).toBe("203.0.113.9");
  });

  it("uses X-Real-IP even when a client-supplied X-Forwarded-For disagrees", () => {
    const ip = getClientIp(
      requestWith({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "203.0.113.9" })
    );
    expect(ip).toBe("203.0.113.9");
  });

  // nginx uses `$proxy_add_x_forwarded_for`, which APPENDS the real peer to
  // whatever the client sent. Taking the first entry therefore reads a
  // fully attacker-controlled value — an attacker rotating it would get an
  // unlimited number of fresh login-rate-limit buckets.
  it("takes the last X-Forwarded-For entry, not the spoofable client-supplied first one", () => {
    const ip = getClientIp(requestWith({ "x-forwarded-for": "1.2.3.4, 203.0.113.9" }));
    expect(ip).toBe("203.0.113.9");
  });

  it("cannot be steered by a forged X-Forwarded-For chain", () => {
    const forged = getClientIp(
      requestWith({ "x-forwarded-for": "10.0.0.1, 10.0.0.2, 10.0.0.3, 203.0.113.9" })
    );
    expect(forged).toBe("203.0.113.9");
  });

  it("handles a single-entry X-Forwarded-For", () => {
    expect(getClientIp(requestWith({ "x-forwarded-for": "203.0.113.9" }))).toBe("203.0.113.9");
  });

  it("ignores empty/whitespace-only header values rather than keying on them", () => {
    expect(getClientIp(requestWith({ "x-forwarded-for": "   " }))).toBe("unknown");
    expect(getClientIp(requestWith({ "x-real-ip": "" }))).toBe("unknown");
  });
});
