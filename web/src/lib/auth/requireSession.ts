import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";

export async function requireSession() {
  const cookieStore = await cookies();
  return getSession(cookieStore.get(SESSION_COOKIE_NAME)?.value) ?? null;
}

export function unauthorized(): NextResponse {
  return NextResponse.json({ error: "Not signed in" }, { status: 401 });
}
