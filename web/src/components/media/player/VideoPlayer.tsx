"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useJellyfinPlayer } from "@/lib/hooks/useJellyfinPlayer";
import { useWatchParty } from "@/lib/hooks/useWatchParty";
import WatchPartyPanel from "@/components/media/player/WatchPartyPanel";

interface VideoPlayerProps {
  itemId: string;
  title: string;
  subtitle?: string;
  backHref: string;
  startPositionSeconds?: number;
  currentUserId: string;
}

export default function VideoPlayer({
  itemId,
  title,
  subtitle,
  backHref,
  startPositionSeconds = 0,
  currentUserId,
}: VideoPlayerProps) {
  const roomCode = useSearchParams().get("party");
  const { videoRef, status, errorMessage, play, pause, seekTo } = useJellyfinPlayer(
    itemId,
    startPositionSeconds
  );
  const watchParty = useWatchParty({
    roomCode,
    playerReady: status === "ready",
    videoRef,
    play,
    pause,
    seekTo,
  });

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <header className="flex items-center gap-4 border-b border-white/10 px-6 py-4">
        <Link
          href={backHref}
          className="
            flex
            h-9
            w-9
            shrink-0
            items-center
            justify-center
            rounded-full
            border
            border-white/10
            bg-white/5
            text-white/70
            transition
            hover:border-[#D4AF37]/50
            hover:text-white
          "
          aria-label="Back"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>

        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold text-white">{title}</h1>
          {subtitle && <p className="truncate text-xs text-white/50">{subtitle}</p>}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <div className="relative flex min-w-0 flex-1 items-center justify-center">
          {/* Kept mounted through every state — the hook attaches the stream to it. */}
          <video
            ref={videoRef}
            controls
            autoPlay
            playsInline
            className={`h-full w-full ${status === "ready" ? "" : "invisible"}`}
          />

          {status === "loading" && (
            <p className="absolute text-sm text-white/50">Starting stream…</p>
          )}

          {status === "error" && (
            <div className="absolute max-w-md px-6 text-center">
              <p className="text-sm text-red-300">{errorMessage}</p>
              <Link
                href={backHref}
                className="mt-4 inline-block text-sm font-medium text-[#D4AF37] hover:underline"
              >
                Go back
              </Link>
            </div>
          )}
        </div>

        {watchParty.isActive && (
          <WatchPartyPanel
            roomCode={roomCode ?? ""}
            connectionStatus={watchParty.connectionStatus}
            participants={watchParty.participants}
            chatLog={watchParty.chatLog}
            onSendChat={watchParty.sendChat}
            currentUserId={currentUserId}
          />
        )}
      </div>
    </div>
  );
}
