import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { checkLoginRateLimit, clearLoginRateLimit, recordFailedLogin } from "@/lib/auth/rateLimit";
import { getClientIp } from "@/lib/auth/clientIp";
import { changePassword, JellyfinError } from "@/lib/jellyfin/client";
import { logServerError } from "@/lib/logger";

interface PasswordBody {
  currentPassword?: unknown;
  newPassword?: unknown;
}

// Jellyfin rejects anything longer anyway; bounded here so a multi-megabyte
// string is never forwarded upstream.
const MAX_PASSWORD_LENGTH = 512;

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => ({}))) as PasswordBody;

  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

  if (
    !currentPassword ||
    newPassword.length < 8 ||
    currentPassword.length > MAX_PASSWORD_LENGTH ||
    newPassword.length > MAX_PASSWORD_LENGTH
  ) {
    return NextResponse.json(
      { error: "Enter your current password and a new password of at least 8 characters." },
      { status: 400 }
    );
  }

  // This endpoint verifies currentPassword against Jellyfin, which makes it a
  // password oracle exactly like /api/auth/login — and having a session is a
  // much lower bar than knowing the password (a borrowed or unattended
  // browser clears it). Deliberately shares login's buckets rather than
  // keeping its own, so neither endpoint can be used to sidestep the other's
  // throttle.
  const ip = getClientIp(request);
  const rateLimit = checkLoginRateLimit(ip, session.jellyfinUsername);

  if (!rateLimit.allowed) {
    const response = NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429 }
    );
    if (rateLimit.retryAfterSeconds) {
      response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
    }
    return response;
  }

  try {
    await changePassword(session.jellyfinUserId, session.jellyfinAccessToken, currentPassword, newPassword);
    clearLoginRateLimit(ip, session.jellyfinUsername);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof JellyfinError && (error.status === 401 || error.status === 403)) {
      recordFailedLogin(ip, session.jellyfinUsername);
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
    }

    logServerError("auth: change password", error);
    return NextResponse.json(
      { error: "Couldn't change your password. Try again shortly." },
      { status: 502 }
    );
  }
}
