"use client";

import Link from "next/link";
import { useId, useRef } from "react";
import { initialsFor } from "@/lib/backdrop";
import { useSignOut } from "@/lib/hooks/useSignOut";

const destinations = [
  { label: "Account settings", href: "/home/settings", icon: "M20 21v-2a7 7 0 0 0-14 0v2 M17 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" },
  { label: "My watchlist", href: "/home/watchlist", icon: "M6 4h12v17l-6-4-6 4V4Z" },
  { label: "Administration", href: "/home/admin", icon: "M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6l-8-3Z M9 12l2 2 4-4" },
] as const;

function MenuIcon({ path }: { path: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0">
      <path d={path} />
    </svg>
  );
}

const rowClass = "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[#D4AF37]";

export default function ProfileMenu({ username, isAdmin }: { username: string; isAdmin: boolean }) {
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { signOut, status } = useSignOut();
  const initials = initialsFor(username);

  return (
    <>
      <button ref={trigger} type="button" aria-label="Profile" title={`Profile · ${username}`} popoverTarget={panelId}
        className="col-start-4 row-start-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/40 bg-gradient-to-b from-[#D4AF37]/20 to-black text-sm font-semibold text-[#D4AF37] transition hover:border-[#D4AF37]/70 focus-visible:outline-2 focus-visible:outline-[#D4AF37]">
        {initials}
      </button>
      <div ref={panel} id={panelId} popover="auto" aria-label="Profile"
        onBlur={(event) => {
          if (event.relatedTarget instanceof Node && event.relatedTarget !== trigger.current && !event.currentTarget.contains(event.relatedTarget)) {
            event.currentTarget.hidePopover();
          }
        }}
        className="fixed inset-auto right-4 top-12 m-0 max-h-[calc(100dvh-5rem)] w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-white/15 bg-[#121110] text-white shadow-2xl sm:right-8 sm:top-20">
        <div className="flex items-center gap-3 border-b border-white/10 bg-gradient-to-br from-[#D4AF37]/10 to-transparent px-4 py-4">
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[#D4AF37]/35 bg-black/35 text-sm font-semibold text-[#D4AF37]">{initials}</span>
          <div className="min-w-0">
            <p className="truncate font-semibold" title={username}>{username}</p>
            <p className="text-xs text-[#d4be80]">{isAdmin ? "Administrator" : "Member"}</p>
          </div>
        </div>
        <nav aria-label="Account" className="p-2">
          {destinations.filter(({ href }) => href !== "/home/admin" || isAdmin).map(({ label, href, icon }) => (
            <Link key={href} href={href} className={rowClass} onNavigate={() => panel.current?.hidePopover()}>
              <MenuIcon path={icon} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-white/10 p-2">
          <button type="button" disabled={status === "pending"} onClick={signOut}
            className={`${rowClass} text-red-300 disabled:opacity-50`}>
            <MenuIcon path="M10 4H5v16h5 M9 12h12 M17 8l4 4-4 4" />
            {status === "pending" ? "Signing out…" : "Sign out"}
          </button>
          {status === "error" && <p role="alert" className="px-3 pb-2 text-xs text-red-300">Couldn’t sign out. Try again.</p>}
        </div>
      </div>
    </>
  );
}
