// Server-only module. In-memory watch-party room registry — mirrors
// src/lib/auth/session.ts's exact pattern (globalThis-pinned Map, since
// Turbopack can load this module as separate instances for Route Handlers
// vs. Server Components). Single-instance only: a server restart drops every
// active party, and this would need a shared backend (e.g. Redis) before any
// multi-instance deployment. Acceptable for this self-hosted, single-machine
// target — the same trade-off the session store already accepts.

import { randomInt, randomUUID } from "crypto";
import type {
  WatchPartyActionType,
  WatchPartyChatMessage,
  WatchPartyEvent,
  WatchPartyParticipant,
  WatchPartyPlaybackState,
  WatchPartyRoomSnapshot,
  WatchPartyRoomSummary,
} from "@/lib/watchParty/types";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 6;

const SUBSCRIBER_LEAVE_GRACE_MS = 15_000;
const EMPTY_ROOM_GRACE_MS = 2 * 60_000;
const ROOM_IDLE_TTL_MS = 60 * 60_000;
const ROOM_MAX_LIFETIME_MS = 6 * 60 * 60_000;
const SWEEP_INTERVAL_MS = 60_000;
const MAX_CHAT_MESSAGES = 100;

interface Participant extends WatchPartyParticipant {
  subscriberCount: number;
  leaveTimer: ReturnType<typeof setTimeout> | null;
}

interface Room {
  roomCode: string;
  itemId: string;
  createdAt: number;
  lastActivityAt: number;
  participants: Map<string, Participant>;
  playback: WatchPartyPlaybackState;
  chatLog: WatchPartyChatMessage[];
  subscribers: Map<string, (event: WatchPartyEvent) => void>;
  emptyRoomTimer: ReturnType<typeof setTimeout> | null;
}

const globalForWatchParty = globalThis as unknown as {
  __vrmWatchPartyRooms?: Map<string, Room>;
  __vrmWatchPartySweepStarted?: boolean;
};

const rooms = globalForWatchParty.__vrmWatchPartyRooms ?? new Map<string, Room>();
globalForWatchParty.__vrmWatchPartyRooms = rooms;

function generateRoomCode(): string {
  let code: string;
  do {
    code = Array.from({ length: ROOM_CODE_LENGTH }, () =>
      ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)]
    ).join("");
  } while (rooms.has(code));
  return code;
}

function toSnapshot(room: Room): WatchPartyRoomSnapshot {
  const { playback } = room;
  const elapsed = playback.isPlaying ? (Date.now() - playback.updatedAt) / 1000 : 0;

  return {
    roomCode: room.roomCode,
    itemId: room.itemId,
    participants: Array.from(room.participants.values()).map(
      ({ jellyfinUserId, jellyfinUsername, joinedAt }) => ({
        jellyfinUserId,
        jellyfinUsername,
        joinedAt,
      })
    ),
    chatLog: room.chatLog,
    playback: { ...playback, positionSeconds: playback.positionSeconds + elapsed },
  };
}

function broadcast(room: Room, event: WatchPartyEvent): void {
  room.subscribers.forEach((send) => send(event));
}

function touch(room: Room): void {
  room.lastActivityAt = Date.now();
}

function scheduleEmptyRoomCheck(room: Room): void {
  if (room.emptyRoomTimer) clearTimeout(room.emptyRoomTimer);
  room.emptyRoomTimer = setTimeout(() => {
    if (room.participants.size === 0) rooms.delete(room.roomCode);
  }, EMPTY_ROOM_GRACE_MS);
}

export function createRoom(itemId: string): WatchPartyRoomSnapshot {
  const roomCode = generateRoomCode();
  const now = Date.now();

  const room: Room = {
    roomCode,
    itemId,
    createdAt: now,
    lastActivityAt: now,
    participants: new Map(),
    playback: { isPlaying: false, positionSeconds: 0, updatedAt: now, updatedBy: "" },
    chatLog: [],
    subscribers: new Map(),
    emptyRoomTimer: null,
  };

  rooms.set(roomCode, room);
  scheduleEmptyRoomCheck(room);
  return toSnapshot(room);
}

export function getRoomSnapshot(roomCode: string): WatchPartyRoomSnapshot | null {
  const room = rooms.get(roomCode);
  return room ? toSnapshot(room) : null;
}

// For the lobby: every room with at least one participant currently in it,
// newest first. A just-created, not-yet-joined room isn't "browsable" yet —
// createRoom's caller joins immediately after via the same join flow anyone
// else would use, so this naturally picks it up once that happens.
export function listActiveRooms(): WatchPartyRoomSummary[] {
  return Array.from(rooms.values())
    .filter((room) => room.participants.size > 0)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((room) => ({
      roomCode: room.roomCode,
      itemId: room.itemId,
      participantCount: room.participants.size,
      createdAt: room.createdAt,
    }));
}

export function joinRoom(
  roomCode: string,
  user: { jellyfinUserId: string; jellyfinUsername: string }
): WatchPartyRoomSnapshot | null {
  const room = rooms.get(roomCode);
  if (!room) return null;

  const existing = room.participants.get(user.jellyfinUserId);
  if (existing) {
    existing.jellyfinUsername = user.jellyfinUsername;
  } else {
    const participant: Participant = {
      ...user,
      joinedAt: Date.now(),
      subscriberCount: 0,
      leaveTimer: null,
    };
    room.participants.set(user.jellyfinUserId, participant);
    if (room.emptyRoomTimer) {
      clearTimeout(room.emptyRoomTimer);
      room.emptyRoomTimer = null;
    }
    touch(room);
    broadcast(room, {
      type: "participant-joined",
      participant: { jellyfinUserId: participant.jellyfinUserId, jellyfinUsername: participant.jellyfinUsername, joinedAt: participant.joinedAt },
    });
  }

  return toSnapshot(room);
}

export function leaveRoom(roomCode: string, jellyfinUserId: string): void {
  const room = rooms.get(roomCode);
  if (!room) return;

  const participant = room.participants.get(jellyfinUserId);
  if (!participant) return;

  if (participant.leaveTimer) clearTimeout(participant.leaveTimer);
  room.participants.delete(jellyfinUserId);
  touch(room);
  broadcast(room, { type: "participant-left", jellyfinUserId });

  if (room.participants.size === 0) scheduleEmptyRoomCheck(room);
}

export function subscribeToRoom(
  roomCode: string,
  user: { jellyfinUserId: string; jellyfinUsername: string },
  send: (event: WatchPartyEvent) => void
): { unsubscribe: () => void } | null {
  const room = rooms.get(roomCode);
  if (!room) return null;

  const participant = room.participants.get(user.jellyfinUserId);
  if (!participant) return null;

  if (participant.leaveTimer) {
    clearTimeout(participant.leaveTimer);
    participant.leaveTimer = null;
  }
  participant.subscriberCount += 1;

  const subscriberId = randomUUID();
  room.subscribers.set(subscriberId, send);

  return {
    unsubscribe: () => {
      room.subscribers.delete(subscriberId);
      participant.subscriberCount = Math.max(0, participant.subscriberCount - 1);

      if (participant.subscriberCount === 0) {
        participant.leaveTimer = setTimeout(() => {
          leaveRoom(roomCode, user.jellyfinUserId);
        }, SUBSCRIBER_LEAVE_GRACE_MS);
      }
    },
  };
}

export function applyPlaybackAction(
  roomCode: string,
  jellyfinUserId: string,
  action: { type: WatchPartyActionType; positionSeconds: number }
): WatchPartyPlaybackState | null {
  const room = rooms.get(roomCode);
  if (!room || !room.participants.has(jellyfinUserId)) return null;

  const state: WatchPartyPlaybackState = {
    isPlaying: action.type !== "pause",
    positionSeconds: action.positionSeconds,
    updatedAt: Date.now(),
    updatedBy: jellyfinUserId,
  };

  room.playback = state;
  touch(room);
  broadcast(room, { type: "playback", state });
  return state;
}

export function addChatMessage(
  roomCode: string,
  user: { jellyfinUserId: string; jellyfinUsername: string },
  message: string
): WatchPartyChatMessage | null {
  const room = rooms.get(roomCode);
  if (!room || !room.participants.has(user.jellyfinUserId)) return null;

  const chatMessage: WatchPartyChatMessage = {
    id: randomUUID(),
    jellyfinUserId: user.jellyfinUserId,
    jellyfinUsername: user.jellyfinUsername,
    message,
    sentAt: Date.now(),
  };

  room.chatLog.push(chatMessage);
  if (room.chatLog.length > MAX_CHAT_MESSAGES) room.chatLog.shift();
  touch(room);
  broadcast(room, { type: "chat", message: chatMessage });
  return chatMessage;
}

// Backstop for any case the per-event grace timers miss (e.g. a browser that
// never fires the stream's cancel() behind a hostile proxy).
if (!globalForWatchParty.__vrmWatchPartySweepStarted) {
  globalForWatchParty.__vrmWatchPartySweepStarted = true;
  setInterval(() => {
    const now = Date.now();
    rooms.forEach((room, roomCode) => {
      const idleTooLong = now - room.lastActivityAt > ROOM_IDLE_TTL_MS;
      const tooOld = now - room.createdAt > ROOM_MAX_LIFETIME_MS;
      if (idleTooLong || tooOld) rooms.delete(roomCode);
    });
  }, SWEEP_INTERVAL_MS);
}
