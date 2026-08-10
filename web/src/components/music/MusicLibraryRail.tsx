"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent, ReactNode } from "react";
import { cardGradientFor, initialsFor } from "@/lib/backdrop";
import { useImageWithFallbacks } from "@/lib/hooks/useImageWithFallbacks";
import { useFollowedArtists } from "@/components/music/useFollowedArtists";
import ListenPartyLauncher from "@/components/music/ListenPartyLauncher";
import { AlbumIcon, HeartIcon, PlusIcon, StarIcon, UsersIcon } from "@/components/music/icons";
import type { RealAlbum, RealArtist } from "@/lib/jellyfin/musicMappers";
import type { RealPlaylist } from "@/components/music/RealPlaylistCard";

function RailItemArt({ itemId, title, rounded }: { itemId: string; title: string; rounded?: boolean }) {
  const { attachRef, src, exhausted, onError } = useImageWithFallbacks([`/api/jellyfin/image/${itemId}`]);

  return (
    <div
      className={`
        relative
        flex
        h-10
        w-10
        shrink-0
        items-center
        justify-center
        overflow-hidden
        bg-gradient-to-br
        text-[9px]
        font-semibold
        text-white/50
        ${rounded ? "rounded-full" : "rounded-md"}
        ${cardGradientFor(itemId)}
      `}
    >
      {!exhausted && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={attachRef}
          src={src}
          alt=""
          onError={onError}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {exhausted && initialsFor(title)}
    </div>
  );
}

interface PinnedTile {
  id: string;
  title: string;
  href: string;
  icon: ReactNode;
}

interface RailItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  gradientSeed: string;
  rounded?: boolean;
}

const PINNED_TILE_STYLES: { from: string; iconClassName: string }[] = [
  { from: "from-[#D4AF37]/40", iconClassName: "text-[#D4AF37]" },
  { from: "from-sky-500/30", iconClassName: "text-sky-300" },
  { from: "from-violet-500/30", iconClassName: "text-violet-300" },
  { from: "from-emerald-500/30", iconClassName: "text-emerald-300" },
];

export default function MusicLibraryRail() {
  const router = useRouter();
  const { followedIds } = useFollowedArtists();
  const [playlists, setPlaylists] = useState<RealPlaylist[]>([]);
  const [recentAlbums, setRecentAlbums] = useState<RealAlbum[]>([]);
  const [artists, setArtists] = useState<RealArtist[]>([]);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [submittingPlaylist, setSubmittingPlaylist] = useState(false);
  const [createPlaylistError, setCreatePlaylistError] = useState<string | null>(null);

  function loadPlaylists() {
    fetch("/api/jellyfin/music/playlists")
      .then((res) => (res.ok ? res.json() : { playlists: [] }))
      .then((data: { playlists: RealPlaylist[] }) => setPlaylists(data.playlists))
      .catch(() => setPlaylists([]));
  }

  useEffect(() => {
    loadPlaylists();

    fetch("/api/jellyfin/music/albums?sort=added&limit=8")
      .then((res) => (res.ok ? res.json() : { albums: [] }))
      .then((data: { albums: RealAlbum[] }) => setRecentAlbums(data.albums))
      .catch(() => setRecentAlbums([]));

    fetch("/api/jellyfin/music/artists?limit=300")
      .then((res) => (res.ok ? res.json() : { artists: [] }))
      .then((data: { artists: RealArtist[] }) => setArtists(data.artists))
      .catch(() => setArtists([]));
  }, []);

  function closeCreatePlaylist() {
    setCreatingPlaylist(false);
    setNewPlaylistName("");
    setCreatePlaylistError(null);
  }

  async function handleCreatePlaylist(event: FormEvent) {
    event.preventDefault();
    const name = newPlaylistName.trim();
    if (!name || submittingPlaylist) return;

    setSubmittingPlaylist(true);
    setCreatePlaylistError(null);

    try {
      const response = await fetch("/api/jellyfin/music/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!response.ok) throw new Error("Failed to create playlist");

      const data = (await response.json()) as { id: string };
      closeCreatePlaylist();
      loadPlaylists();
      router.push(`/home/music/playlist/${data.id}`);
    } catch {
      setCreatePlaylistError("Couldn't create playlist. Try again.");
    } finally {
      setSubmittingPlaylist(false);
    }
  }

  const pinnedTiles: PinnedTile[] = [
    {
      id: "pinned-liked",
      title: "Liked Songs",
      href: "/home/music/library?mode=liked",
      icon: <HeartIcon className={`h-4 w-4 ${PINNED_TILE_STYLES[0].iconClassName}`} filled />,
    },
    {
      id: "pinned-albums",
      title: "Albums",
      href: "/home/music/library?mode=albums",
      icon: <AlbumIcon className={`h-4 w-4 ${PINNED_TILE_STYLES[1].iconClassName}`} />,
    },
    {
      id: "pinned-following",
      title: "Following",
      href: "/home/music/library?mode=following",
      icon: <UsersIcon className={`h-4 w-4 ${PINNED_TILE_STYLES[2].iconClassName}`} />,
    },
    {
      id: "pinned-favorites",
      title: "Favorites",
      href: "/home/music/library?mode=favorites",
      icon: <StarIcon className={`h-4 w-4 ${PINNED_TILE_STYLES[3].iconClassName}`} filled />,
    },
  ];

  const playlistItems: RailItem[] = playlists.map((playlist) => ({
    id: `rail-${playlist.id}`,
    title: playlist.title,
    subtitle: "Playlist",
    href: `/home/music/playlist/${playlist.id}`,
    gradientSeed: playlist.id,
  }));

  const albumItems: RailItem[] = recentAlbums.map((album) => ({
    id: `rail-${album.id}`,
    title: album.title,
    subtitle: "Album",
    href: `/home/music/album/${album.id}`,
    gradientSeed: album.id,
  }));

  const artistItems: RailItem[] = artists
    .filter((artist) => followedIds.includes(artist.id))
    .map((artist) => ({
      id: `rail-${artist.id}`,
      title: artist.name,
      subtitle: "Artist",
      href: `/home/music/artist/${artist.id}`,
      gradientSeed: artist.id,
      rounded: true,
    }));

  const items = [...playlistItems, ...albumItems, ...artistItems];

  return (
    <aside
      className="
        flex
        h-full
        w-72
        shrink-0
        flex-col
        rounded-2xl
        border
        border-white/10
        bg-black/20
      "
    >
      <div className="flex items-center justify-between px-4 pt-4">
        <h2 className="text-sm font-semibold text-white">Your Library</h2>

        <button
          type="button"
          onClick={() => (creatingPlaylist ? closeCreatePlaylist() : setCreatingPlaylist(true))}
          aria-label="Create playlist"
          title="Create playlist"
          aria-expanded={creatingPlaylist}
          className="
            flex
            h-7
            w-7
            items-center
            justify-center
            rounded-full
            text-white/60
            transition
            hover:bg-white/10
            hover:text-white
          "
        >
          <PlusIcon className="h-4 w-4" />
        </button>
      </div>

      {creatingPlaylist && (
        <form onSubmit={handleCreatePlaylist} className="mt-3 px-4">
          <input
            ref={(element) => element?.focus()}
            type="text"
            value={newPlaylistName}
            onChange={(event) => setNewPlaylistName(event.target.value)}
            placeholder="Playlist name"
            maxLength={100}
            className="
              w-full
              rounded-lg
              border
              border-white/10
              bg-black/30
              px-3
              py-2
              text-sm
              text-white
              placeholder:text-white/40
              focus:border-[#D4AF37]/40
              focus:outline-none
            "
          />

          {createPlaylistError && (
            <p className="mt-1.5 text-xs text-red-400">{createPlaylistError}</p>
          )}

          <div className="mt-2 flex gap-2">
            <button
              type="submit"
              disabled={!newPlaylistName.trim() || submittingPlaylist}
              className="
                flex-1
                rounded-lg
                bg-white
                px-3
                py-1.5
                text-xs
                font-semibold
                text-black
                transition
                hover:bg-white/90
                disabled:cursor-not-allowed
                disabled:opacity-40
              "
            >
              {submittingPlaylist ? "Creating…" : "Create"}
            </button>

            <button
              type="button"
              onClick={closeCreatePlaylist}
              className="
                rounded-lg
                border
                border-white/10
                px-3
                py-1.5
                text-xs
                text-white/60
                transition
                hover:text-white
              "
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="mt-3">
        <ListenPartyLauncher />
      </div>

      <div className="space-y-1 px-2">
        {pinnedTiles.map((tile, index) => (
          <Link
            key={tile.id}
            href={tile.href}
            className="
              flex
              items-center
              gap-3
              rounded-lg
              px-2
              py-2
              transition
              hover:bg-white/5
            "
          >
            <div
              className={`
                flex
                h-10
                w-10
                shrink-0
                items-center
                justify-center
                rounded-md
                bg-gradient-to-br
                to-black
                ${PINNED_TILE_STYLES[index].from}
              `}
            >
              {tile.icon}
            </div>

            <p className="truncate text-sm font-medium text-white">{tile.title}</p>
          </Link>
        ))}
      </div>

      <div className="my-3 h-px bg-white/10" />

      <div className="scrollbar-gold min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-4">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="
              flex
              items-center
              gap-3
              rounded-lg
              px-2
              py-2
              transition
              hover:bg-white/5
            "
          >
            <RailItemArt itemId={item.gradientSeed} title={item.title} rounded={item.rounded} />

            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{item.title}</p>
              <p className="truncate text-xs text-white/40">{item.subtitle}</p>
            </div>
          </Link>
        ))}
      </div>
    </aside>
  );
}
