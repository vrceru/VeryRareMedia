"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const staticMainLinks = [
  { label: "Home", href: "/home" },
  { label: "Live Now", href: "/home/live", live: true },
];

const trailingMainLinks = [
  { label: "Music", href: "/home/music" },
  { label: "Games", href: "/home/games" },
];

const userLinks = [
  { label: "Watchlist", href: "/home/watchlist" },
  { label: "Requests", href: "/home/requests" },
  { label: "Downloads", href: "/home/downloads" },
];

function navLinkClass(isActive: boolean) {
  return `
    flex
    w-full
    items-center
    gap-2
    rounded-lg
    px-4
    py-3
    text-left
    text-sm
    transition
    ${
      isActive
        ? "bg-[#D4AF37]/10 text-[#D4AF37]"
        : "text-white/70 hover:bg-black/20 hover:text-white"
    }
  `;
}

interface SidebarProps {
  closeOnNavigate: boolean;
  open: boolean;
  onClose: () => void;
  libraries: { id: string; name: string }[];
}

export default function Sidebar({ closeOnNavigate, open, onClose, libraries }: SidebarProps) {
  const pathname = usePathname();
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;

      if (asideRef.current?.contains(target)) return;
      if ((target as HTMLElement).closest?.("#sidebar-toggle-button")) return;

      onClose();
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open, onClose]);

  return (
    <aside
      ref={asideRef}
      inert={!open}
      className={`
        fixed
        left-0
        top-24 sm:top-20
        z-40
        h-[calc(100dvh-6rem)] overflow-y-auto sm:h-[calc(100vh-5rem)]
        w-64
        border-r
        border-white/10
        bg-black/95 sm:bg-black/20
        px-6
        py-8
        text-white
        backdrop-blur-2xl
        transition-transform
        duration-300
        ease-in-out
        ${open ? "translate-x-0" : "-translate-x-full"}
      `}
    >
      <nav onClick={(event) => {
        if (closeOnNavigate && (event.target as HTMLElement).closest("a")) onClose();
      }} className="flex min-h-full flex-col justify-between">

        <div className="space-y-2">

          {staticMainLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={navLinkClass(
                pathname === link.href || pathname.startsWith(`${link.href}/`)
              )}
            >
              {link.live && (
                <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-red-500" />
              )}
              {link.label}
            </Link>
          ))}

          {libraries.map((library) => {
            const href = `/home/library/${library.id}`;
            return (
              <Link
                key={library.id}
                href={href}
                className={navLinkClass(pathname === href)}
              >
                {library.name}
              </Link>
            );
          })}

          {trailingMainLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={navLinkClass(
                pathname === link.href || pathname.startsWith(`${link.href}/`)
              )}
            >
              {link.label}
            </Link>
          ))}


          <div className="my-6 h-px bg-white/10" />


          {userLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={navLinkClass(pathname === link.href)}
            >
              {link.label}
            </Link>
          ))}


          <div className="my-6 h-px bg-white/10" />


          <Link
            href="/home/admin"
            className={navLinkClass(pathname === "/home/admin")}
          >
            Admin
          </Link>

        </div>


        <div className="space-y-2">
          <Link
            href="/home/support"
            className={navLinkClass(pathname === "/home/support")}
          >
            Support
          </Link>

          <Link
            href="/home/settings"
            className={navLinkClass(pathname === "/home/settings")}
          >
            Settings
          </Link>
        </div>

      </nav>
    </aside>
  );
}
