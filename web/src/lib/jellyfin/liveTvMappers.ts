import type { JellyfinItem } from "@/lib/jellyfin/client";

export interface LiveChannel {
  id: string;
  name: string;
  note?: string;
  hasLogo: boolean;
}

// M3U playlists pack presentation noise into the channel name: a stream
// resolution nobody browsing needs, and bracketed caveats like "[Geo-blocked]"
// that do matter but read as clutter inline.
const RESOLUTION_SUFFIX = /\s*\(\d{3,4}p\)/gi;
const BRACKETED_NOTE = /\s*\[([^\]]+)\]/g;

export function mapLiveChannel(item: JellyfinItem): LiveChannel {
  const notes = [...item.Name.matchAll(BRACKETED_NOTE)].map((match) => match[1]);
  const name = item.Name.replace(RESOLUTION_SUFFIX, "").replace(BRACKETED_NOTE, "").trim();

  return {
    id: item.Id,
    name: name || item.Name,
    note: notes.length > 0 ? notes.join(" · ") : undefined,
    hasLogo: Boolean(item.ImageTags?.Primary),
  };
}

// A channel carried by more than one M3U playlist is imported once per playlist,
// so overlapping regional lists (a state list plus a city list) produce visible
// duplicates. Jellyfin has no field tying the copies together — the name is all
// they share.
export function dedupeChannelsByName(channels: LiveChannel[]): LiveChannel[] {
  const seen = new Set<string>();

  return channels.filter((channel) => {
    const key = channel.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
