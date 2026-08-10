import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { authenticateByName, JellyfinError, JellyfinUnreachableError } from "@/lib/jellyfin/client";
import { createSession, SESSION_COOKIE_NAME, SESSION_MAX_AGE_SECONDS } from "@/lib/auth/session";
import { checkLoginRateLimit, recordFailedLogin, clearLoginRateLimit } from "@/lib/auth/rateLimit";
import { getClientIp } from "@/lib/auth/clientIp";

// Floor every response to a constant minimum duration so failure responses
// can't be distinguished from success by timing (or "user not found" from
// "wrong password", since Jellyfin's own timing could otherwise leak that).
const MIN_RESPONSE_MS = 400;
const GENERIC_ERROR = "Invalid username or password.";

// Compares Origin against the Host header directly, the same technique
// Next.js's own built-in Server Action CSRF protection uses — request.url's
// host isn't reliable for this in standalone/Docker deployments (observed:
// it stayed mismatched against a real, correct Origin in production).
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // same-origin requests from fetch() may omit Origin
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const startedAt = Date.now();

  async function finish(response: NextResponse): Promise<NextResponse> {
    const elapsed = Date.now() - startedAt;
    if (elapsed < MIN_RESPONSE_MS) {
      await new Promise((resolve) => setTimeout(resolve, MIN_RESPONSE_MS - elapsed));
    }
    return response;
  }

  if (!isSameOrigin(request)) {
    return finish(NextResponse.json({ error: GENERIC_ERROR }, { status: 403 }));
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return finish(NextResponse.json({ error: GENERIC_ERROR }, { status: 400 }));
  }

  const { username, password } = (body ?? {}) as { username?: unknown; password?: unknown };

  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.trim().length === 0 ||
    password.length === 0 ||
    username.length > 256 ||
    password.length > 512
  ) {
    return finish(NextResponse.json({ error: GENERIC_ERROR }, { status: 400 }));
  }

  const ip = getClientIp(request);
  const rateLimit = checkLoginRateLimit(ip, username);

  if (!rateLimit.allowed) {
    const response = NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429 }
    );
    if (rateLimit.retryAfterSeconds) {
      response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
    }
    return finish(response);
  }

  try {
    const auth = await authenticateByName(username, password);
    clearLoginRateLimit(ip, username);

    const sessionId = createSession({
      jellyfinUserId: auth.User.Id,
      jellyfinUsername: auth.User.Name,
      jellyfinAccessToken: auth.AccessToken,
      jellyfinServerId: auth.ServerId,
      isAdmin: auth.User.Policy?.IsAdministrator ?? false,
    });

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, sessionId, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === "true",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return finish(NextResponse.json({ user: { id: auth.User.Id, name: auth.User.Name } }));
  } catch (error) {
    if (error instanceof JellyfinUnreachableError) {
      // Don't count unreachable-server failures against the account/IP —
      // that's an infrastructure problem, not a login attempt.
      return finish(
        NextResponse.json(
          { error: "Couldn't reach the media server. Check it's online and try again." },
          { status: 502 }
        )
      );
    }

    recordFailedLogin(ip, username);

    if (error instanceof JellyfinError && (error.status === 401 || error.status === 403)) {
      return finish(NextResponse.json({ error: GENERIC_ERROR }, { status: 401 }));
    }

    return finish(
      NextResponse.json(
        { error: "The media server returned an unexpected error. Try again shortly." },
        { status: 502 }
      )
    );
  }
}
