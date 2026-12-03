"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { UsersIcon } from "@/components/music/icons";
import SessionSettingsFields from "@/components/music/SessionSettingsFields";
import { DEFAULT_LISTEN_PARTY_SETTINGS, LISTEN_PARTY_ROOM_CODE } from "@/lib/listenParty/settings";
import type { ListenPartyPresetSummary } from "@/lib/listenParty/types";
import { useMusicResource } from "@/lib/hooks/useMusicResource";

type LauncherMode = "start" | "join" | "saved";

interface Props {
  hudTriggerClassName?: string;
  inline?: boolean;
  playerButton?: boolean;
  onNavigate?: () => void;
}

export default function ListenPartyLauncher({ hudTriggerClassName, inline = false, playerButton = false, onNavigate }: Props) {
  const router = useRouter();
  const { currentTrack, queue, queueIndex } = useMusicPlayer();
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<LauncherMode>("start");
  const [joinCode, setJoinCode] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState(DEFAULT_LISTEN_PARTY_SETTINGS);
  const saved = useMusicResource<{ presets: ListenPartyPresetSummary[] }>(
    open && mode === "saved" ? "/api/listen-party/presets" : null,
  );

  function close() {
    setOpen(false);
    setMode("start");
    setJoinCode("");
    setError(null);
  }

  async function openSession(body: object) {
    if (starting) return;
    setStarting(true);
    setError(null);

    try {
      const response = await fetch("/api/listen-party", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error("Failed to create listen party");

      const { roomCode } = (await response.json()) as { roomCode: string };

      // Best-effort only: the Clipboard API is unavailable outside secure
      // contexts (e.g. plain http:// on a LAN IP, not just localhost/https),
      // where navigator.clipboard is undefined and would otherwise throw
      // here and abort the redirect below over a copy that's just a nicety.
      if (navigator.clipboard?.writeText) {
        const shareUrl = `${window.location.origin}/home/music?party=${roomCode}`;
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      close();
      onNavigate?.();
      router.push(`/home/music?party=${roomCode}`);
    } catch {
      setError("Couldn't start a listen party. Try again.");
    } finally {
      setStarting(false);
    }
  }

  function handleStart(event: FormEvent) {
    event.preventDefault();
    if (currentTrack) void openSession({ queue, queueIndex, settings });
  }

  function handleJoin(event: FormEvent) {
    event.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!LISTEN_PARTY_ROOM_CODE.test(code)) {
      setError("Enter the six-character room code.");
      return;
    }
    close();
    onNavigate?.();
    router.push(`/home/music?party=${code}`);
  }

  return (
    <div
      className={inline ? "" : hudTriggerClassName ? "contents" : "relative px-4 pb-3"}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        close();
        triggerRef.current?.focus();
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-label={playerButton ? "Sessions" : undefined}
        aria-controls={open ? panelId : undefined}
        className={hudTriggerClassName ?? `
          flex
          w-full
          items-center
          gap-2
          rounded-lg
          border
          border-white/10
          bg-white/5
          px-3
          py-2
          text-xs
          font-medium
          text-white/70
          transition
          hover:border-[#D4AF37]/40
          hover:text-white
        `}
      >
        <UsersIcon className={hudTriggerClassName ? "size-5 text-[#F3C969]" : "h-4 w-4"} />
        {!playerButton && (hudTriggerClassName ? "Sessions" : "Listen Together")}
      </button>

      {open && (
        <div
          id={panelId}
          className={`
            ${inline ? "relative" : "absolute top-full"}
            z-20
            mt-2
            rounded-xl
            border
            border-white/10
            bg-black/95
            p-3
            shadow-[0_20px_50px_rgba(0,0,0,0.6)]
            backdrop-blur-2xl
            ${hudTriggerClassName && !inline ? "inset-x-0 mx-auto max-w-md" : !inline ? "inset-x-4" : ""}
          `}
        >
          <div className="mb-3 flex gap-1 rounded-lg bg-white/5 p-1">
            <button
              type="button"
              onClick={() => setMode("start")}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
                mode === "start" ? "bg-white text-black" : "text-white/60 hover:text-white"
              }`}
            >
              Start
            </button>
            <button
              type="button"
              onClick={() => setMode("join")}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${
                mode === "join" ? "bg-white text-black" : "text-white/60 hover:text-white"
              }`}
            >
              Join
            </button>
            <button type="button" onClick={() => setMode("saved")}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium transition ${mode === "saved" ? "bg-white text-black" : "text-white/60 hover:text-white"}`}>
              Saved
            </button>
          </div>

          {mode === "start" ? (
            <form onSubmit={handleStart} className="max-h-[60dvh] space-y-3 overflow-y-auto overscroll-contain">
              {currentTrack ? (
                <p className="mb-2 truncate text-xs text-white/50">
                  Starts from <span className="text-white/80">{currentTrack.title}</span>
                </p>
              ) : (
                <p className="mb-2 text-xs text-white/40">Play something first to start a party.</p>
              )}

              <SessionSettingsFields settings={settings} onChange={setSettings} />
              <button
                type="submit"
                disabled={!currentTrack || starting || !settings.name.trim()}
                className="
                  w-full
                  rounded-lg
                  bg-white
                  px-3
                  py-2
                  text-xs
                  font-semibold
                  text-black
                  transition
                  hover:bg-white/90
                  disabled:cursor-not-allowed
                  disabled:opacity-40
                "
              >
                {starting ? "Starting…" : "Start session"}
              </button>
            </form>
          ) : mode === "join" ? (
            <form onSubmit={handleJoin} className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                aria-label="Session code"
                onChange={(event) => setJoinCode(event.target.value)}
                placeholder="Enter code"
                maxLength={6}
                className="
                  min-w-0
                  flex-1
                  rounded-lg
                  border
                  border-white/10
                  bg-white/5
                  px-3
                  py-2
                  text-xs
                  uppercase
                  tracking-widest
                  text-white
                  placeholder:normal-case
                  placeholder:tracking-normal
                  placeholder:text-white/30
                  focus:border-[#D4AF37]/40
                  focus:outline-none
                "
              />
              <button
                type="submit"
                disabled={!joinCode.trim()}
                className="
                  shrink-0
                  rounded-lg
                  bg-white
                  px-3
                  py-2
                  text-xs
                  font-semibold
                  text-black
                  transition
                  hover:bg-white/90
                  disabled:cursor-not-allowed
                  disabled:opacity-40
                "
              >
                Join
              </button>
            </form>
          ) : (
            <div className="max-h-[60dvh] space-y-2 overflow-y-auto overscroll-contain">
              {saved.status === "loading" && <p role="status" className="text-sm text-white/65">Loading saved sessions…</p>}
              {(saved.status === "error" || saved.status === "missing") && <p role="alert" className="text-sm text-red-200">Saved sessions couldn’t load.</p>}
              {saved.status === "ready" && (saved.data.presets.length === 0
                ? <p className="text-sm text-white/65">Save a setup from a session you host.</p>
                : saved.data.presets.map((preset) => (
                    <button key={preset.id} type="button" disabled={starting}
                      onClick={() => void openSession({ presetId: preset.id })}
                      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-white/10 px-3 py-2 text-left text-sm hover:bg-white/10 disabled:opacity-50">
                      <span className="min-w-0 truncate">{preset.settings.name}</span>
                      <span className="shrink-0 text-xs text-[#F3C969]">Reopen</span>
                    </button>
                  )))}
            </div>
          )}

          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}
