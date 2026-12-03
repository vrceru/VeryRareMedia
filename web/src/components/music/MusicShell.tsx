"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { useListenParty } from "@/lib/hooks/useListenParty";
import MusicLibraryRail from "@/components/music/MusicLibraryRail";
import QueuePanel from "@/components/music/QueuePanel";
import ListenPartyPanel from "@/components/music/ListenPartyPanel";
import { canControlListenParty, LISTEN_PARTY_ROOM_CODE } from "@/lib/listenParty/settings";

interface MusicShellProps {
  children: ReactNode;
  currentUserId: string;
}

export default function MusicShell({ children, currentUserId }: MusicShellProps) {
  const { audioRef, audioElementVersion, queue, queueIndex, sessionTransport, setSpectrumRoom, setSessionAccess } = useMusicPlayer();
  const router = useRouter();
  const rawRoomCode = useSearchParams().get("party")?.trim().toUpperCase();
  const roomCode = rawRoomCode && LISTEN_PARTY_ROOM_CODE.test(rawRoomCode) ? rawRoomCode : null;

  const listenParty = useListenParty({
    roomCode,
    currentUserId,
    audioElementVersion,
    audioRef,
    queue,
    queueIndex,
    play: sessionTransport.play,
    pause: sessionTransport.pausePlayback,
    seekTo: sessionTransport.seekTo,
    playQueue: sessionTransport.syncQueue,
  });
  const { hostId, spectrum, settings } = listenParty;
  useEffect(() => {
    setSpectrumRoom(roomCode ? { code: roomCode, isHost: hostId === currentUserId, settings: spectrum } : null);
    return () => setSpectrumRoom(null);
  }, [currentUserId, hostId, roomCode, setSpectrumRoom, spectrum]);

  useEffect(() => {
    setSessionAccess(roomCode ? {
      isHost: hostId === currentUserId,
      canControl: canControlListenParty(settings, hostId, currentUserId),
    } : null);
    return () => setSessionAccess(null);
  }, [currentUserId, hostId, roomCode, setSessionAccess, settings]);

  function leaveSession() {
    if (roomCode) {
      void fetch(`/api/listen-party/${roomCode}/leave`, { method: "POST", keepalive: true }).catch(() => {});
    }
    router.replace("/home/music");
  }

  return (
    <div className="flex items-start gap-6 hud:flex-col">
      <div className="sticky top-32 hidden h-[calc(100vh-9rem)] shrink-0 md:block hud:hidden">
        <MusicLibraryRail />
      </div>

      <div className="min-w-0 flex-1 space-y-10 hud:w-full">{children}</div>

      {listenParty.isActive ? (
        <div className="sticky top-32 hidden h-[calc(100vh-9rem)] shrink-0 lg:block hud:static hud:order-first hud:block hud:h-auto hud:w-full">
          <ListenPartyPanel
            key={roomCode}
            roomCode={roomCode ?? ""}
            connectionStatus={listenParty.connectionStatus}
            participants={listenParty.participants}
            chatLog={listenParty.chatLog}
            onSendChat={listenParty.sendChat}
            currentUserId={currentUserId}
            hostId={hostId}
            settings={settings}
            onLeave={leaveSession}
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
