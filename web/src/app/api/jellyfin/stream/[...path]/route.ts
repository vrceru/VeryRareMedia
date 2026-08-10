import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { fetchStream, JellyfinUnreachableError } from "@/lib/jellyfin/client";
import {
  isPlaylistContentType,
  rewritePlaylist,
  stripTokenParams,
} from "@/lib/jellyfin/streamProxy";
import { logServerError } from "@/lib/logger";

// Headers that describe the byte range being served. Dropping them breaks
// seeking on direct-played files.
const PASSTHROUGH_HEADERS = ["content-length", "content-range", "accept-ranges"];

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { path } = await params;
  const search = new URLSearchParams(request.nextUrl.searchParams);
  stripTokenParams(search);

  const query = search.toString();
  // Encoding each segment keeps a crafted path from escaping the media routes.
  const target = `/${path.map(encodeURIComponent).join("/")}${query ? `?${query}` : ""}`;

  try {
    const upstream = await fetchStream(
      target,
      session.jellyfinAccessToken,
      request.headers.get("range")
    );

    if (!upstream.ok || !upstream.body) {
      return new NextResponse(null, { status: upstream.status });
    }

    const contentType = upstream.headers.get("content-type") ?? "application/octet-stream";

    if (isPlaylistContentType(contentType)) {
      return new NextResponse(rewritePlaylist(await upstream.text()), {
        status: upstream.status,
        headers: { "Content-Type": contentType, "Cache-Control": "no-store" },
      });
    }

    const headers = new Headers({ "Content-Type": contentType, "Cache-Control": "no-store" });
    for (const name of PASSTHROUGH_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }

    return new NextResponse(upstream.body, { status: upstream.status, headers });
  } catch (error) {
    logServerError("stream proxy", error);
    return new NextResponse(null, {
      status: error instanceof JellyfinUnreachableError ? 502 : 500,
    });
  }
}
