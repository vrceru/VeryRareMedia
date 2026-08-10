import { NextRequest, NextResponse } from "next/server";
import { requireSession, unauthorized } from "@/lib/auth/requireSession";
import {
  fetchImage,
  JellyfinUnreachableError,
  type JellyfinImageType,
} from "@/lib/jellyfin/client";

const IMAGE_TYPES: JellyfinImageType[] = ["Primary", "Backdrop", "Thumb"];

function imageTypeFrom(value: string | null): JellyfinImageType {
  return IMAGE_TYPES.find((type) => type === value) ?? "Primary";
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ itemId: string }> }
) {
  const session = await requireSession();
  if (!session) return unauthorized();

  const { itemId } = await params;
  const type = imageTypeFrom(request.nextUrl.searchParams.get("type"));

  try {
    const response = await fetchImage(itemId, type, session.jellyfinAccessToken);

    if (!response.ok || !response.body) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(response.body, {
      status: 200,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "image/jpeg",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    const status = error instanceof JellyfinUnreachableError ? 502 : 500;
    return new NextResponse(null, { status });
  }
}
