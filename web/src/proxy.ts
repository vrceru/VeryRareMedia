import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/auth/session";

// Defense-in-depth only: this is a *stateless* presence check on the session
// cookie, not real validation. Every protected Server Component layout and
// API route already validates the session properly via getSession()/
// requireSession() (the source of truth for whether it's actually valid or
// expired) — this just stops a request with no cookie at all from ever
// reaching a protected page's render path in the first place.
//
// It deliberately does NOT import session.ts's in-memory session Map.
// Next's own proxy docs warn against relying on shared modules/globals here,
// since proxy is meant to be able to run outside the app's main runtime (up
// to and including a CDN edge) in some deployments — even though it defaults
// to the Node.js runtime for this single-instance self-hosted target.
export function proxy(request: NextRequest) {
  const hasSessionCookie = request.cookies.has(SESSION_COOKIE_NAME);

  if (!hasSessionCookie) {
    return NextResponse.redirect(new URL("/signin", request.url));
  }
}

export const config = {
  matcher: ["/home/:path*", "/watch/:path*"],
};
