"use client";

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from "react";
import type { SharedSpectrum } from "@/lib/audio/spectrum";
import { canControlListenParty, DEFAULT_LISTEN_PARTY_SETTINGS } from "@/lib/listenParty/settings";
import type {
  ListenPartyChatMessage,
  ListenPartyEvent,
  ListenPartyParticipant,
  ListenPartyPlaybackState,
  ListenPartyRoomSnapshot,
  ListenPartySettings,
  ListenPartyTrack,
} from "@/lib/listenParty/types";

export type ListenPartyConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

interface UseListenPartyOptions {
  roomCode: string | null;
  currentUserId: string;
  audioElementVersion: number;
  audioRef: RefObject<HTMLAudioElement | null>;
  queue: ListenPartyTrack[];
  queueIndex: number;
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  playQueue: (tracks: ListenPartyTrack[], startIndex?: number) => void;
}

export interface UseListenPartyResult {
  isActive: boolean;
  connectionStatus: ListenPartyConnectionStatus;
  participants: ListenPartyParticipant[];
  chatLog: ListenPartyChatMessage[];
  sendChat: (message: string) => void;
  hostId?: string;
  spectrum: SharedSpectrum | null;
  settings: ListenPartySettings;
}

// A remote sync event applied imperatively (seekTo/play/pause) fires the same
// native "play"/"pause"/"seeked" events a real user action would — this guard
// prevents re-broadcasting our own applied event back as new local intent.
// Track changes get a longer window since attaching a new track's audio
// source is an async network round trip (see MusicPlayerContext's negotiation
// effect), unlike a same-track play/pause/seek which is instant.
const ECHO_SUPPRESS_MS = 500;
const TRACK_CHANGE_SUPPRESS_MS = 2_000;
const SEEK_DRIFT_THRESHOLD_SECONDS = 1.5;

function sameTrackIds(a: ListenPartyTrack[], b: ListenPartyTrack[]): boolean {
  return a.length === b.length && a.every((track, index) => track.id === b[index]?.id);
}

export function useListenParty({
  roomCode,
  currentUserId,
  audioElementVersion,
  audioRef,
  queue,
  queueIndex,
  play,
  pause,
  seekTo,
  playQueue,
}: UseListenPartyOptions): UseListenPartyResult {
  const [connectionStatus, setConnectionStatus] = useState<ListenPartyConnectionStatus>("connecting");
  const [participants, setParticipants] = useState<ListenPartyParticipant[]>([]);
  const [chatLog, setChatLog] = useState<ListenPartyChatMessage[]>([]);
  const [hostId, setHostId] = useState<string>();
  const [spectrum, setSpectrum] = useState<SharedSpectrum | null>(null);
  const [settings, setSettings] = useState(DEFAULT_LISTEN_PARTY_SETTINGS);
  const suppressUntilRef = useRef(0);
  const lastSyncedQueueRef = useRef<{ queue: ListenPartyTrack[]; queueIndex: number } | null>(null);

  // Resets local room state the instant roomCode changes, rather than
  // waiting a render for the effect below to notice.
  const [syncedRoomCode, setSyncedRoomCode] = useState(roomCode);
  if (roomCode !== syncedRoomCode) {
    setSyncedRoomCode(roomCode);
    setConnectionStatus("connecting");
    setParticipants([]);
    setChatLog([]);
    setHostId(undefined);
    setSpectrum(null);
    setSettings(DEFAULT_LISTEN_PARTY_SETTINGS);
  }

  const applyRemoteQueue = useEffectEvent((nextQueue: ListenPartyTrack[], nextIndex: number) => {
    lastSyncedQueueRef.current = { queue: nextQueue, queueIndex: nextIndex };
    suppressUntilRef.current = Date.now() + TRACK_CHANGE_SUPPRESS_MS;
    playQueue(nextQueue, nextIndex);
  });

  const applyRemotePlayback = useEffectEvent((state: ListenPartyPlaybackState, snapshot = false) => {
    const audio = audioRef.current;
    suppressUntilRef.current = Math.max(suppressUntilRef.current, Date.now() + ECHO_SUPPRESS_MS);
    if (snapshot || (audio && Math.abs(audio.currentTime - state.positionSeconds) > SEEK_DRIFT_THRESHOLD_SECONDS)) {
      seekTo(state.positionSeconds);
    }
    if (state.isPlaying) {
      play();
    } else {
      pause();
    }
  });

  useEffect(() => {
    if (!roomCode) return;
    lastSyncedQueueRef.current = null;

    let cancelled = false;
    let source: EventSource | null = null;

    function applySnapshot(room: ListenPartyRoomSnapshot) {
      setParticipants(room.participants);
      setChatLog(room.chatLog);
      setHostId(room.hostId);
      setSpectrum(room.spectrum ?? null);
      setSettings(room.settings ?? DEFAULT_LISTEN_PARTY_SETTINGS);
      applyRemoteQueue(room.queue, room.queueIndex);
      if (room.queue.length > 0) applyRemotePlayback(room.playback, true);
    }

    // The SSE connection must not open until the join POST has actually
    // registered this user as a participant — subscribeToRoom on the server
    // rejects a subscriber who isn't a participant yet (see watch-party's
    // identical fix for the same race).
    fetch(`/api/listen-party/${roomCode}/join`, { method: "POST" })
      .then((response) => {
        if (!response.ok) throw new Error("Could not join session");
        return response.json();
      })
      .then((data: { room: ListenPartyRoomSnapshot }) => {
        if (cancelled) return;
        applySnapshot(data.room);

        source = new EventSource(`/api/listen-party/${roomCode}/events`);

        source.onopen = () => {
          if (!cancelled) setConnectionStatus("connected");
        };
        source.onerror = () => {
          if (!cancelled) setConnectionStatus("disconnected");
        };
        source.onmessage = (message) => {
          if (cancelled) return;

          const event = JSON.parse(message.data) as ListenPartyEvent;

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
            case "queue":
              if (
                lastSyncedQueueRef.current?.queueIndex !== event.queueIndex ||
                !sameTrackIds(lastSyncedQueueRef.current.queue, event.queue)
              ) {
                applyRemoteQueue(event.queue, event.queueIndex);
              }
              break;
            case "playback":
              applyRemotePlayback(event.state);
              break;
            case "spectrum":
              setSpectrum(event.settings);
              break;
            case "settings":
              setSettings(event.settings);
              setHostId(event.hostId);
              break;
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
  }, [roomCode]);

  // Broadcasts local play/pause/seek intent on the current track.
  useEffect(() => {
    if (!roomCode) return;
    const audio = audioRef.current;
    if (!audio) return;

    function broadcastAction(type: "play" | "pause" | "seek") {
      if (!canControlListenParty(settings, hostId, currentUserId) || Date.now() < suppressUntilRef.current) return;
      void fetch(`/api/listen-party/${roomCode}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, positionSeconds: audio!.currentTime }),
        keepalive: true,
      }).catch(() => {});
    }

    const onPlay = () => broadcastAction("play");
    const onPause = () => {
      if (audio.readyState > 0 && !audio.ended) broadcastAction("pause");
    };
    const onSeeked = () => broadcastAction("seek");

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("seeked", onSeeked);

    return () => {
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("seeked", onSeeked);
    };
  }, [roomCode, audioRef, audioElementVersion, settings, hostId, currentUserId]);

  // Broadcasts local queue/track changes (skip next/prev, picking a
  // different song) — watches the player's own queue/queueIndex rather than
  // wrapping every call site that can change them.
  useEffect(() => {
    if (!roomCode || !canControlListenParty(settings, hostId, currentUserId)) return;

    const last = lastSyncedQueueRef.current;
    if (!last) return;
    const changed = last.queueIndex !== queueIndex || !sameTrackIds(last.queue, queue);
    if (!changed) return;

    lastSyncedQueueRef.current = { queue, queueIndex };
    if (queue.length === 0) return;

    void fetch(`/api/listen-party/${roomCode}/queue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queue, queueIndex }),
      keepalive: true,
    }).catch(() => {});
  }, [roomCode, queue, queueIndex, settings, hostId, currentUserId]);

  function sendChat(message: string): void {
    if (!roomCode) return;
    const trimmed = message.trim();
    if (!trimmed) return;

    void fetch(`/api/listen-party/${roomCode}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: trimmed }),
      keepalive: true,
    }).catch(() => {});
  }

  return {
    isActive: roomCode !== null,
    connectionStatus,
    participants,
    chatLog,
    sendChat,
    hostId,
    spectrum,
    settings,
  };
}
