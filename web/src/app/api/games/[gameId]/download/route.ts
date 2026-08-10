import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import { getGameEntry, resolveDownloadTarget } from "@/lib/games/scanner";
import { contentDispositionFor, parseRange } from "@/lib/games/range";

export const runtime = "nodejs";

function toWebStream(nodeStream: ReturnType<typeof createReadStream>): ReadableStream<Uint8Array> {
  return Readable.toWeb(nodeStream) as unknown as ReadableStream<Uint8Array>;
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ gameId: string }> }) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { gameId } = await params;
  const entry = await getGameEntry(gameId);
  if (!entry) return new NextResponse(null, { status: 404 });

  const target = await resolveDownloadTarget(entry);
  if (!target) return new NextResponse(null, { status: 404 });

  const { absolutePath, size, filename } = target;
  const range = parseRange(request.headers.get("range"), size);

  if (range === "unsatisfiable") {
    return new NextResponse(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    });
  }

  const disposition = contentDispositionFor(filename);
  const baseHeaders: HeadersInit = {
    "Content-Type": "application/octet-stream",
    "Content-Disposition": disposition,
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-store",
  };

  if (range) {
    const { start, end } = range;
    return new NextResponse(toWebStream(createReadStream(absolutePath, { start, end })), {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }

  return new NextResponse(toWebStream(createReadStream(absolutePath)), {
    status: 200,
    headers: { ...baseHeaders, "Content-Length": String(size) },
  });
}
