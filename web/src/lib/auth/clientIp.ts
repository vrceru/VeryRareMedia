// Resolves the client IP that the login rate limiter keys on, so it must not
// be steerable by the client itself — an attacker who can pick their own key
// gets an unlimited supply of fresh buckets and the throttle stops meaning
// anything (see src/lib/auth/rateLimit.ts).
//
// This app sits behind its own nginx (see the deploy notes / HANDOFF.md),
// which sets both:
//   proxy_set_header X-Real-IP        $remote_addr;
//   proxy_set_header X-Forwarded-For  $proxy_add_x_forwarded_for;
//
// X-Real-IP is assigned the real TCP peer and *overwrites* whatever the
// client sent, so it's the trustworthy one and is preferred here.
// $proxy_add_x_forwarded_for, by contrast, APPENDS the real peer to the
// client-supplied header — so in "1.2.3.4, <real ip>" the client controls
// everything except the final entry. Reading the first entry (the usual
// convention when you trust the whole chain) would read attacker-controlled
// input; the last entry is the one this app's own proxy wrote.

function firstNonEmpty(value: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

export function getClientIp(request: Request): string {
  const realIp = firstNonEmpty(request.headers.get("x-real-ip"));
  if (realIp) return realIp;

  const forwardedFor = firstNonEmpty(request.headers.get("x-forwarded-for"));
  if (forwardedFor) {
    const hops = forwardedFor
      .split(",")
      .map((hop) => hop.trim())
      .filter((hop) => hop.length > 0);

    const nearestTrusted = hops[hops.length - 1];
    if (nearestTrusted) return nearestTrusted;
  }

  return "unknown";
}
