"use client";

// A Series has no media file of its own — Jellyfin can't negotiate playback
// for one directly (see MediaDetailModal's identical resolution). Every
// entry point that can create/join a watch party from a search result
// (rather than an already-loaded item detail) needs this same resolution
// step before creating the room, or the room ends up pointed at an
// unplayable series id.
export async function resolvePlaybackTarget(itemId: string, itemType: string): Promise<string | null> {
  if (itemType !== "Series") return itemId;

  const response = await fetch(`/api/jellyfin/items/${itemId}`);
  if (!response.ok) return null;

  const data = (await response.json()) as { defaultEpisodeId?: string };
  return data.defaultEpisodeId ?? null;
}
