"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import ListenPartyLauncher from "@/components/music/ListenPartyLauncher";
import { useSignOut } from "@/lib/hooks/useSignOut";
import styles from "./MobileHud.module.css";

const icons = {
  Home: "m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 21v-7h6v7",
  Media: "M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z M10 10l5 3-5 3z",
  Account: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2",
  More: "M4 7h16 M4 12h16 M4 17h16",
} as const;

type DockTab = keyof typeof icons;
type Sheet = Exclude<DockTab, "Home">;

const tabs: DockTab[] = ["Home", "Media", "Account", "More"];
const tabClass = "relative flex h-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-[0.65rem] font-semibold text-white drop-shadow-sm focus-visible:outline-2 focus-visible:outline-[#f3c969]";
const itemClass = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#f3c969]";

function DockIcon({ tab }: { tab: DockTab }) {
  return (
    <svg viewBox="0 0 24 24" className="relative size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={icons[tab]} />
    </svg>
  );
}

interface Props {
  libraries: { id: string; name: string }[];
  username: string;
  isAdmin: boolean;
  onVideoSessions: () => void;
}

export default function MobileBrowseDock({ libraries, username, isAdmin, onVideoSessions }: Props) {
  const pathname = usePathname();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [focusSheet, setFocusSheet] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const sheetId = useId();
  const { signOut, status } = useSignOut();
  const current = sheet ?? (pathname === "/home" ? "Home"
    : /^\/home\/(music|live|games|library)(\/|$)/.test(pathname ?? "") ? "Media"
    : /^\/home\/(watchlist|settings)(\/|$)/.test(pathname ?? "") ? "Account" : "More");

  function close(restoreFocus = false) {
    setSheet(null);
    if (restoreFocus) trigger.current?.focus();
  }

  const links = (destinations: { href: string; label: string }[]) => destinations.map(({ href, label }) => (
    <Link key={href} href={href} onClick={() => close()} className={itemClass}>{label}</Link>
  ));

  function tabContent(tab: DockTab) {
    return (
      <>
        {current === tab && <motion.span layoutId="mobile-dock-selection" className="absolute inset-0 rounded-full border border-white/20 bg-white/15 shadow-[inset_0_1px_0_#ffffff23]" />}
        <DockIcon tab={tab} />
        <span className="relative">{tab}</span>
      </>
    );
  }

  return (
    <div className="hidden hud:block" onKeyDown={(event) => {
      if (event.key !== "Escape" || !sheet) return;
      event.stopPropagation();
      close(true);
    }}>
      <MotionConfig reducedMotion="user">
        <nav aria-label="Mobile navigation" className={`${styles.dock} ${styles.glass} z-[53] grid grid-cols-4 rounded-full p-1`}>
          {tabs.map((tab) => tab === "Home" ? (
            <Link key={tab} href="/home" onClick={() => close()} aria-current={pathname === "/home" ? "page" : undefined} className={tabClass}>
              {tabContent(tab)}
            </Link>
          ) : (
            <button key={tab} type="button" aria-expanded={sheet === tab} aria-controls={sheet === tab ? sheetId : undefined}
              className={tabClass} onClick={(event) => {
                trigger.current = event.currentTarget;
                setFocusSheet(event.detail === 0);
                setSheet(sheet === tab ? null : tab);
              }}>
              {tabContent(tab)}
            </button>
          ))}
        </nav>
        <AnimatePresence>
          {sheet && (
            <div key="sheet-ui">
              <div className="fixed inset-0 z-[56] bg-black/15" onClick={() => close(true)} aria-hidden="true" />
              <motion.section
                id={sheetId}
                aria-label={sheet}
                tabIndex={-1}
                ref={(node) => { if (focusSheet) node?.focus(); }}
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 12, opacity: 0 }}
                transition={{ duration: 0.18 }}
                className={`${styles.sheet} ${styles.glass} z-[57] overflow-y-auto rounded-[1.6rem] p-3 focus:outline-none`}
              >
                <div className="flex items-center justify-between gap-3 pl-3">
                  <h2 className="truncate text-base font-semibold">{sheet === "Account" ? username : sheet}</h2>
                  <button type="button" aria-label={`Close ${sheet}`} onClick={() => close(true)} className="size-11 shrink-0 rounded-full text-xl hover:bg-white/10">×</button>
                </div>
                {sheet === "Media" && links([
                  { href: "/home/music", label: "Music" },
                  ...libraries.map(({ id, name }) => ({ href: `/home/library/${id}`, label: name })),
                  { href: "/home/live", label: "Live TV" },
                  { href: "/home/games", label: "Gaming" },
                ])}
                {sheet === "Account" && (
                  <>
                    {links([
                      { href: "/home/settings", label: "Profile" },
                      { href: "/home/music/library", label: "Music Library" },
                      { href: "/home/music/library?mode=liked", label: "Liked Songs" },
                      { href: "/home/watchlist", label: "Watchlist" },
                      { href: "/home#watch-history", label: "Continue Watching" },
                      { href: "/home#listening-history", label: "Continue Listening" },
                      ...(isAdmin ? [{ href: "/home/admin", label: "Admin" }] : []),
                    ])}
                    <button type="button" className={itemClass} disabled={status === "pending"} onClick={signOut}>
                      {status === "pending" ? "Signing out…" : "Sign out"}
                    </button>
                    {status === "error" && <p role="alert" className="px-3 py-2 text-sm text-red-200">Couldn’t sign out. Try again.</p>}
                  </>
                )}
                {sheet === "More" && (
                  <>
                    <section className="mb-2 border-b border-white/15 pb-2" aria-label="Sessions">
                      <h3 className="px-3 pt-2 text-xs font-semibold text-white/75">Sessions</h3>
                      <ListenPartyLauncher hudTriggerClassName={itemClass} label="Music" inline onNavigate={() => close()} />
                      <button type="button" className={itemClass} aria-label="Video Sessions" onClick={() => { close(); onVideoSessions(); }}>Video</button>
                    </section>
                    {links([
                      { href: "/home/settings", label: "Settings" },
                      { href: "/home/requests", label: "Requests" },
                      { href: "/home/downloads", label: "Downloads" },
                      { href: "/home/support", label: "Support" },
                    ])}
                  </>
                )}
              </motion.section>
            </div>
          )}
        </AnimatePresence>
      </MotionConfig>
    </div>
  );
}
