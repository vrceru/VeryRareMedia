import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getLyrics, LyricsUnavailableError } from "@/lib/lyrics/genius";
import { getLrclibLyrics } from "@/lib/lyrics/lrclib";
import { cleanTitle } from "@/lib/lyrics/cleanTitle";
import { estimateSyncedLines } from "@/lib/lyrics/estimateSync";
import { logServerError } from "@/lib/logger";

export async function GET(request: NextRequest) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const rawTitle = request.nextUrl.searchParams.get("title")?.trim();
  const artist = request.nextUrl.searchParams.get("artist")?.trim() ?? "";
  const durationParam = request.nextUrl.searchParams.get("duration");
  const duration = durationParam ? Number(durationParam) : undefined;

  if (!rawTitle) {
    return NextResponse.json({ error: "A track title is required" }, { status: 400 });
  }

  const title = cleanTitle(rawTitle);

  try {
    // LRCLIB carries real per-line timestamps, which is what makes the
    // scrolling, line-by-line display possible — try it first. Genius never
    // has timing data, only full-text lyrics, so it's the fallback for
    // tracks LRCLIB doesn't have. Either way the response always carries a
    // `synced` line list — when no real timing exists anywhere, lines are
    // spread evenly across the track's duration and flagged "estimated" so
    // the scrolling display still works, without ever claiming a precision
    // that isn't real.
    const lrclib = await getLrclibLyrics(title, artist, duration).catch(() => null);
    if (lrclib?.synced?.length) {
      return NextResponse.json({ synced: lrclib.synced, precision: "synced" });
    }
    if (lrclib?.plain) {
      return NextResponse.json({
        synced: estimateSyncedLines(lrclib.plain, duration),
        precision: "estimated",
      });
    }

    const genius = await getLyrics(title, artist);
    if (!genius) {
      return NextResponse.json({ error: "No lyrics found for this track." }, { status: 404 });
    }
    return NextResponse.json({
      synced: estimateSyncedLines(genius.lyrics, duration),
      precision: "estimated",
      geniusUrl: genius.geniusUrl,
    });
  } catch (error) {
    if (error instanceof LyricsUnavailableError) {
      return NextResponse.json(
        { error: "Lyrics aren't configured on this server yet." },
        { status: 501 }
      );
    }
    logServerError("GET /api/lyrics", error);
    return NextResponse.json({ error: "Couldn't fetch lyrics." }, { status: 502 });
  }
}
