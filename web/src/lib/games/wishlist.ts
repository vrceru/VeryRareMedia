// Server-only. Per-account Wishlist storage for the Games detail page — the
// first code in this app that writes to disk (everything else is either
// read-only fs, like the games scanner, or an in-memory globalThis cache,
// like the session store). One JSON file per Jellyfin account, keyed by
// jellyfinUserId (see src/lib/auth/session.ts), so a wishlist follows an
// account across devices/browsers rather than living in localStorage.
//
// No file locking: this is a single-household app, and the worst case of two
// near-simultaneous toggles from the same account is one silently losing to
// the other (last-write-wins) — not corruption, not a crash. This is the
// same scale of tradeoff this app already accepts for its in-memory
// globalThis stores (see session.ts, scanner.ts's scan cache).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { logServerError } from "@/lib/logger";

function getDataRoot(): string {
  const configured = process.env.WISHLIST_DATA_PATH?.trim();
  return configured && configured.length > 0 ? configured : "/app/data/wishlist";
}

// jellyfinUserId never actually contains anything but a GUID-like string in
// practice, but this is user-account-controlled input reaching a filesystem
// path, so it's sanitized defensively regardless — same posture as the games
// scanner's allow-listing of game.json's `file` field.
function fileFor(jellyfinUserId: string): string {
  const safeId = jellyfinUserId.replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(getDataRoot(), `${safeId}.json`);
}

interface WishlistFile {
  gameIds: string[];
}

function isWishlistFile(value: unknown): value is WishlistFile {
  return (
    typeof value === "object" &&
    value !== null &&
    Array.isArray((value as { gameIds?: unknown }).gameIds) &&
    (value as { gameIds: unknown[] }).gameIds.every((id) => typeof id === "string")
  );
}

async function readWishlistFile(jellyfinUserId: string): Promise<string[]> {
  try {
    const raw = await readFile(fileFor(jellyfinUserId), "utf-8");
    const data: unknown = JSON.parse(raw);
    return isWishlistFile(data) ? data.gameIds : [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    logServerError(`wishlist: reading ${jellyfinUserId}`, error);
    return [];
  }
}

async function writeWishlistFile(jellyfinUserId: string, gameIds: string[]): Promise<void> {
  await mkdir(getDataRoot(), { recursive: true });
  await writeFile(fileFor(jellyfinUserId), JSON.stringify({ gameIds } satisfies WishlistFile), "utf-8");
}

export async function getWishlist(jellyfinUserId: string): Promise<string[]> {
  return readWishlistFile(jellyfinUserId);
}

export async function isWishlisted(jellyfinUserId: string, gameId: string): Promise<boolean> {
  const gameIds = await readWishlistFile(jellyfinUserId);
  return gameIds.includes(gameId);
}

export async function addToWishlist(jellyfinUserId: string, gameId: string): Promise<void> {
  const gameIds = await readWishlistFile(jellyfinUserId);
  if (gameIds.includes(gameId)) return;
  await writeWishlistFile(jellyfinUserId, [...gameIds, gameId]);
}

export async function removeFromWishlist(jellyfinUserId: string, gameId: string): Promise<void> {
  const gameIds = await readWishlistFile(jellyfinUserId);
  if (!gameIds.includes(gameId)) return;
  await writeWishlistFile(jellyfinUserId, gameIds.filter((id) => id !== gameId));
}
