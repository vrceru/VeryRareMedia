"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { UsersIcon } from "@/components/music/icons";

type LauncherMode = "start" | "join";

export default function ListenPartyLauncher() {
  const router = useRouter();
  const { currentTrack, queue, queueIndex } = useMusicPlayer();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<LauncherMode>("start");
  const [joinCode, setJoinCode] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    setMode("start");
    setJoinCode("");
    setError(null);
  }

  async function handleStart() {
    if (!currentTrack || starting) return;
    setStarting(true);
    setError(null);

    try {
      const response = await fetch("/api/listen-party", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queue, queueIndex }),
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
      router.push(`/home/music?party=${roomCode}`);
    } catch {
      setError("Couldn't start a listen party. Try again.");
      setStarting(false);
    }
  }

  function handleJoin(event: FormEvent) {
    event.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) return;
    close();
    router.push(`/home/music?party=${code}`);
  }

  return (
    <div className="relative px-4 pb-3">
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        className="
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
        "
      >
        <UsersIcon className="h-4 w-4" />
        Listen Together
      </button>

      {open && (
        <div
          className="
            absolute
            left-4
            right-4
            top-full
            z-20
            mt-2
            rounded-xl
            border
            border-white/10
            bg-black/95
            p-3
            shadow-[0_20px_50px_rgba(0,0,0,0.6)]
            backdrop-blur-2xl
          "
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
          </div>

          {mode === "start" ? (
            <div>
              {currentTrack ? (
                <p className="mb-2 truncate text-xs text-white/50">
                  Starts from <span className="text-white/80">{currentTrack.title}</span>
                </p>
              ) : (
                <p className="mb-2 text-xs text-white/40">Play something first to start a party.</p>
              )}

              <button
                type="button"
                onClick={handleStart}
                disabled={!currentTrack || starting}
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
                {starting ? "Starting…" : "Start a Listen Party"}
              </button>
            </div>
          ) : (
            <form onSubmit={handleJoin} className="flex gap-2">
              <input
                type="text"
                value={joinCode}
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
          )}

          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </div>
      )}
    </div>
  );
}
