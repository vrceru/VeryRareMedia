import Link from "next/link";
import ListenPartyLauncher from "@/components/music/ListenPartyLauncher";
import { AlbumIcon, HeartIcon, QueueIcon } from "@/components/music/icons";

const shortcuts = [
  { label: "Liked Songs", href: "/home/music/library?mode=liked", Icon: HeartIcon },
  { label: "Playlists", href: "/home/music/library?mode=playlists", Icon: QueueIcon },
  { label: "Albums", href: "/home/music/library?mode=albums", Icon: AlbumIcon },
] as const;

const actionClassName =
  "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl px-1 py-2 text-center text-[11px] leading-tight font-medium text-white/85 transition-colors active:bg-white/12 focus-visible:outline-2 focus-visible:outline-[#F3C969]";

export default function MobileMusicHud() {
  return (
    <nav
      aria-label="Music shortcuts"
      className="relative isolate grid grid-cols-4 rounded-2xl border border-white/15 bg-neutral-900/75 p-1 shadow-[0_12px_32px_#0007] backdrop-blur-xl"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] bg-linear-to-b from-white/12 via-white/4 to-transparent" />
      {shortcuts.map(({ label, href, Icon }) => (
        <Link key={href} href={href} className={actionClassName}>
          <Icon className="size-5 text-[#F3C969]" />
          {label}
        </Link>
      ))}
      <ListenPartyLauncher hudTriggerClassName={actionClassName} />
    </nav>
  );
}
