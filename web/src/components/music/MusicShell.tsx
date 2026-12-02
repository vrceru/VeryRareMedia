"use client";

import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { useListenParty } from "@/lib/hooks/useListenParty";
import MusicLibraryRail from "@/components/music/MusicLibraryRail";
import QueuePanel from "@/components/music/QueuePanel";
import ListenPartyPanel from "@/components/music/ListenPartyPanel";

interface MusicShellProps {
  children: ReactNode;
  currentUserId: string;
}

export default function MusicShell({ children, currentUserId }: MusicShellProps) {
  const { audioRef, queue, queueIndex, play, pausePlayback, seekTo, syncQueue, setSpectrumRoom } = useMusicPlayer();
  const roomCode = useSearchParams().get("party");

  const listenParty = useListenParty({
    roomCode,
    audioRef,
    queue,
    queueIndex,
    play,
    pause: pausePlayback,
    seekTo,
    playQueue: syncQueue,
  });
  const { hostId, spectrum } = listenParty;
  useEffect(() => {
    setSpectrumRoom(roomCode ? { code: roomCode, isHost: hostId === currentUserId, settings: spectrum } : null);
    return () => setSpectrumRoom(null);
  }, [currentUserId, hostId, roomCode, setSpectrumRoom, spectrum]);

  return (
    <div className="flex items-start gap-6">
      <div className="sticky top-32 hidden h-[calc(100vh-9rem)] shrink-0 md:block hud:hidden">
        <MusicLibraryRail />
      </div>

      <div className="min-w-0 flex-1 space-y-10">{children}</div>

      {listenParty.isActive ? (
        <div className="sticky top-32 hidden h-[calc(100vh-9rem)] shrink-0 lg:block">
          <ListenPartyPanel
            roomCode={roomCode ?? ""}
            connectionStatus={listenParty.connectionStatus}
            participants={listenParty.participants}
            chatLog={listenParty.chatLog}
            onSendChat={listenParty.sendChat}
            currentUserId={currentUserId}
          />
        </div>
      ) : (
        <div className="sticky top-32 hidden h-[calc(100vh-9rem)] shrink-0 lg:block">
          <QueuePanel />
        </div>
      )}
    </div>
  );
}
