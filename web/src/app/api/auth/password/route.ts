import { NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { changePassword, JellyfinError } from "@/lib/jellyfin/client";
import { logServerError } from "@/lib/logger";

interface PasswordBody {
  currentPassword?: unknown;
  newPassword?: unknown;
}

export async function POST(request: Request) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const body = (await request.json().catch(() => ({}))) as PasswordBody;

  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

  if (!currentPassword || newPassword.length < 8) {
    return NextResponse.json(
      { error: "Enter your current password and a new password of at least 8 characters." },
      { status: 400 }
    );
  }

  try {
    await changePassword(session.jellyfinUserId, session.jellyfinAccessToken, currentPassword, newPassword);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof JellyfinError && (error.status === 401 || error.status === 403)) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 401 });
    }

    logServerError("auth: change password", error);
    return NextResponse.json(
      { error: "Couldn't change your password. Try again shortly." },
      { status: 502 }
    );
  }
}
