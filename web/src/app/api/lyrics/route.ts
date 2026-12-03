import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getLyrics } from "@/lib/lyrics/genius";
import { getLrclibLyrics } from "@/lib/lyrics/lrclib";
import { getLibraryLyrics } from "@/lib/jellyfin/client";
import { lookupMetadata } from "@/lib/lyrics/cleanTitle";
import { estimateSyncedLines, type LyricsResponse } from "@/lib/lyrics/estimateSync";
import { logServerError } from "@/lib/logger";

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const rawTitle = request.nextUrl.searchParams.get("title")?.trim();
  const rawArtist = request.nextUrl.searchParams.get("artist")?.trim() ?? "";
  const durationParam = request.nextUrl.searchParams.get("duration");
  const requestedDuration = Number(durationParam);
  const duration = Number.isFinite(requestedDuration) && requestedDuration > 0
    ? requestedDuration
    : undefined;

  if (!rawTitle) {
    return NextResponse.json({ error: "A track title is required" }, { status: 400 });
  }

  const { title, artist } = lookupMetadata(rawTitle, rawArtist);

  try {
    let lookupFailed = false;
    const timed = await getLrclibLyrics(title, artist, duration, request.nextUrl.searchParams.get("album")?.trim()).catch((error: unknown) => {
      lookupFailed = true;
      logServerError("LRCLIB lookup", error);
      return null;
    });
    if (timed?.synced) {
      return NextResponse.json<LyricsResponse>({ synced: timed.synced, precision: "synced" });
    }

    const trackId = request.nextUrl.searchParams.get("trackId");
    let libraryLyrics: Awaited<ReturnType<typeof getLibraryLyrics>> = null;
    if (trackId && /^(?:[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.test(trackId)) {
      libraryLyrics = await getLibraryLyrics(trackId, session.jellyfinAccessToken).catch((error: unknown) => {
        logServerError("Library lyrics lookup", error);
        return null;
      });

    }
    if (libraryLyrics) return NextResponse.json(libraryLyrics);
    if (timed?.instrumental) return NextResponse.json<LyricsResponse>({ instrumental: true });
    const plain = timed?.plain ?? (await getLyrics(title, artist))?.lyrics;
    if (!plain) {
      if (lookupFailed) return NextResponse.json({ error: "Lyrics service unavailable." }, { status: 502 });
      return NextResponse.json({ error: "No lyrics found for this track." }, { status: 404 });
    }
    return NextResponse.json<LyricsResponse>({
      synced: estimateSyncedLines(plain, duration),
      precision: "estimated",
    });
  } catch (error) {
    logServerError("GET /api/lyrics", error);
    return NextResponse.json({ error: "Couldn't fetch lyrics." }, { status: 502 });
  }
}
