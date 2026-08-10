"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type {
  WatchPartyChatMessage,
  WatchPartyEvent,
  WatchPartyParticipant,
  WatchPartyPlaybackState,
  WatchPartyRoomSnapshot,
} from "@/lib/watchParty/types";

export type WatchPartyConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

interface UseWatchPartyOptions {
  roomCode: string | null;
  playerReady: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
}

export interface UseWatchPartyResult {
  isActive: boolean;
  connectionStatus: WatchPartyConnectionStatus;
  roomItemId: string | null;
  participants: WatchPartyParticipant[];
  chatLog: WatchPartyChatMessage[];
  sendChat: (message: string) => void;
}

// A remote sync event applied imperatively (seekTo/play/pause) fires the same
// native "play"/"pause"/"seeked" events a real user action would. Without
// this guard the hook would immediately re-broadcast its own applied event
// back to the server as if it were new local intent, causing an echo loop.
const ECHO_SUPPRESS_MS = 500;
const SEEK_DRIFT_THRESHOLD_SECONDS = 1.5;

function leaveBeacon(roomCode: string): void {
  const url = `/api/watch-party/${roomCode}/leave`;
  if (typeof navigator.sendBeacon === "function") {
    navigator.sendBeacon(url, new Blob([], { type: "application/json" }));
    return;
  }
  void fetch(url, { method: "POST", keepalive: true }).catch(() => {});
}

function applyRemotePlayback(
  state: WatchPartyPlaybackState,
  video: HTMLVideoElement,
  controls: { play: () => void; pause: () => void; seekTo: (seconds: number) => void }
): void {
  if (Math.abs(video.currentTime - state.positionSeconds) > SEEK_DRIFT_THRESHOLD_SECONDS) {
    controls.seekTo(state.positionSeconds);
  }
  if (state.isPlaying) {
    controls.play();
  } else {
    controls.pause();
  }
}

export function useWatchParty({
  roomCode,
  playerReady,
  videoRef,
  play,
  pause,
  seekTo,
}: UseWatchPartyOptions): UseWatchPartyResult {
  const [connectionStatus, setConnectionStatus] = useState<WatchPartyConnectionStatus>("connecting");
  const [roomItemId, setRoomItemId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<WatchPartyParticipant[]>([]);
  const [chatLog, setChatLog] = useState<WatchPartyChatMessage[]>([]);
  const suppressUntilRef = useRef(0);

  // Resets local room state the instant roomCode changes, rather than
  // waiting a render for the effect below to notice.
  const [syncedRoomCode, setSyncedRoomCode] = useState(roomCode);
  if (roomCode !== syncedRoomCode) {
    setSyncedRoomCode(roomCode);
    setConnectionStatus("connecting");
    setRoomItemId(null);
    setParticipants([]);
    setChatLog([]);
  }

  useEffect(() => {
    if (!roomCode) return;

    let cancelled = false;
    let source: EventSource | null = null;

    function applySnapshot(room: WatchPartyRoomSnapshot) {
      setRoomItemId(room.itemId);
      setParticipants(room.participants);
      setChatLog(room.chatLog);

      const video = videoRef.current;
      if (video) {
        suppressUntilRef.current = Date.now() + ECHO_SUPPRESS_MS;
        applyRemotePlayback(room.playback, video, { play, pause, seekTo });
      }
    }

    // The SSE connection must not open until the join POST has actually
    // registered this user as a participant — subscribeToRoom on the server
    // rejects a subscriber who isn't a participant yet, so opening these
    // concurrently is a real race: on unlucky timing the stream connects,
    // silently fails to register, and sits open forever receiving only the
    // initial snapshot and heartbeats, never a live broadcast.
    fetch(`/api/watch-party/${roomCode}/join`, { method: "POST" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { room: WatchPartyRoomSnapshot } | null) => {
        if (cancelled) return;
        if (data) applySnapshot(data.room);

        source = new EventSource(`/api/watch-party/${roomCode}/events`);

        source.onopen = () => {
          if (!cancelled) setConnectionStatus("connected");
        };
        source.onerror = () => {
          if (!cancelled) setConnectionStatus("disconnected");
        };
        source.onmessage = (message) => {
          if (cancelled) return;

          const event = JSON.parse(message.data) as WatchPartyEvent;

          switch (event.type) {
            case "state":
              applySnapshot(event.room);
              break;
            case "participant-joined":
              setParticipants((current) => [
                ...current.filter((p) => p.jellyfinUserId !== event.participant.jellyfinUserId),
                event.participant,
              ]);
              break;
            case "participant-left":
              setParticipants((current) =>
                current.filter((p) => p.jellyfinUserId !== event.jellyfinUserId)
              );
              break;
            case "playback": {
              const video = videoRef.current;
              if (video) {
                suppressUntilRef.current = Date.now() + ECHO_SUPPRESS_MS;
                applyRemotePlayback(event.state, video, { play, pause, seekTo });
              }
              break;
            }
            case "chat":
              setChatLog((current) => [...current, event.message]);
              break;
          }
        };
      })
      .catch(() => {
        if (!cancelled) setConnectionStatus("error");
      });

    return () => {
      cancelled = true;
      source?.close();
    };
    // play/pause/seekTo/videoRef are stable wrappers around a ref and don't
    // need to retrigger this effect — same precedent as MusicPlayerContext.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode]);

  useEffect(() => {
    if (!roomCode || !playerReady) return;
    const video = videoRef.current;
    if (!video) return;

    function broadcast(type: "play" | "pause" | "seek") {
      if (Date.now() < suppressUntilRef.current) return;
      void fetch(`/api/watch-party/${roomCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, positionSeconds: video!.currentTime }),
        keepalive: true,
      }).catch(() => {});
    }

    const onPlay = () => broadcast("play");
    const onPause = () => broadcast("pause");
    const onSeeked = () => broadcast("seek");

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("seeked", onSeeked);

    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("seeked", onSeeked);
    };
  }, [roomCode, playerReady, videoRef]);

  useEffect(() => {
    if (!roomCode) return;
    return () => {
      leaveBeacon(roomCode);
    };
  }, [roomCode]);

  function sendChat(message: string): void {
    if (!roomCode) return;
    const trimmed = message.trim();
    if (!trimmed) return;

    void fetch(`/api/watch-party/${roomCode}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: trimmed }),
      keepalive: true,
    }).catch(() => {});
  }

  return {
    isActive: roomCode !== null,
    connectionStatus,
    roomItemId,
    participants,
    chatLog,
    sendChat,
  };
}
