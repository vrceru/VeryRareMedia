import { NextResponse } from "next/server";
import { JellyfinError, JellyfinUnreachableError } from "./client";
import { logServerError } from "@/lib/logger";

// Upstream detail is logged but never returned to the browser — Jellyfin error
// bodies can contain server paths and internal state.
export function jellyfinErrorResponse(scope: string, error: unknown): NextResponse {
  logServerError(scope, error);

  if (error instanceof JellyfinUnreachableError) {
    return NextResponse.json({ error: "Could not reach the media server" }, { status: 502 });
  }

  if (error instanceof JellyfinError) {
    if (error.status === 401 || error.status === 403) {
      return NextResponse.json({ error: "The media server rejected this session" }, { status: 401 });
    }
    if (error.status === 404) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    // A failure upstream is a gateway problem, not a bug in this app. Reporting
    // it as 502 lets the UI offer a retry instead of showing a generic crash.
    return NextResponse.json({ error: "The media server returned an error" }, { status: 502 });
  }

  return NextResponse.json({ error: "Unexpected error" }, { status: 500 });
}
