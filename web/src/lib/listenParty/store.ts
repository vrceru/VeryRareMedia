// Server-only module. In-memory listen-party room registry — mirrors
// src/lib/watchParty/store.ts's exact pattern (globalThis-pinned Map, since
// Turbopack can load this module as separate instances for Route Handlers
// vs. Server Components). Single-instance only: a server restart drops every
// active party. Acceptable for this self-hosted, single-machine target — the
// same trade-off the watch-party and session stores already accept.
//
// The one real difference from watch-party: this room tracks a whole queue +
// index (music is played as a queue, not a single item), so track changes
// (skip next/prev, picking a different song) are a distinct "queue" event
// from "playback" (play/pause/seek on the current track).

import { randomInt, randomUUID } from "crypto";
import type { SharedSpectrum } from "@/lib/audio/spectrum";
import { canControlListenParty, DEFAULT_LISTEN_PARTY_SETTINGS } from "@/lib/listenParty/settings";
import type {
  ListenPartyActionType,
  ListenPartyChatMessage,
  ListenPartyEvent,
  ListenPartyParticipant,
  ListenPartyPlaybackState,
  ListenPartyPreset,
  ListenPartyRoomSnapshot,
  ListenPartySettings,
  ListenPartyTrack,
} from "@/lib/listenParty/types";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 6;

const SUBSCRIBER_LEAVE_GRACE_MS = 15_000;
const EMPTY_ROOM_GRACE_MS = 2 * 60_000;
const ROOM_IDLE_TTL_MS = 60 * 60_000;
const ROOM_MAX_LIFETIME_MS = 6 * 60 * 60_000;
const SWEEP_INTERVAL_MS = 60_000;
const MAX_CHAT_MESSAGES = 100;
const MAX_QUEUE_LENGTH = 500;

interface Participant extends ListenPartyParticipant {
  subscriberCount: number;
  leaveTimer: ReturnType<typeof setTimeout> | null;
}

interface Room {
  roomCode: string;
  queue: ListenPartyTrack[];
  queueIndex: number;
  createdAt: number;
  lastActivityAt: number;
  participants: Map<string, Participant>;
  playback: ListenPartyPlaybackState;
  settings: ListenPartySettings;
  chatLog: ListenPartyChatMessage[];
  subscribers: Map<string, { userId: string; send: (event: ListenPartyEvent) => void }>;
  emptyRoomTimer: ReturnType<typeof setTimeout> | null;
  hostId?: string;
  spectrum?: SharedSpectrum | null;
}

const globalForListenParty = globalThis as unknown as {
  __vrmListenPartyRooms?: Map<string, Room>;
  __vrmListenPartySweepStarted?: boolean;
};

const rooms = globalForListenParty.__vrmListenPartyRooms ?? new Map<string, Room>();
globalForListenParty.__vrmListenPartyRooms = rooms;

// NaN sails straight through Math.min/Math.max — `Math.max(0, Math.min(NaN, n))`
// is NaN, not 0 — so a single bad queueIndex would be stored as the room's
// live index and broadcast to everyone, where every client would index its
// queue with it, find nothing, and be stuck. Clamping here (in addition to the
// routes rejecting it) keeps a wedged room impossible regardless of caller.
function clampQueueIndex(queueIndex: number, queueLength: number): number {
  if (Number.isNaN(queueIndex)) return 0;
  return Math.max(0, Math.min(Math.floor(queueIndex), queueLength - 1));
}

function generateRoomCode(): string {
  let code: string;
  do {
    code = Array.from({ length: ROOM_CODE_LENGTH }, () =>
      ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)]
    ).join("");
  } while (rooms.has(code));
  return code;
}

function toSnapshot(room: Room): ListenPartyRoomSnapshot {
  const { playback } = room;
  const elapsed = playback.isPlaying ? (Date.now() - playback.updatedAt) / 1000 : 0;

  return {
    roomCode: room.roomCode,
    queue: room.queue,
    queueIndex: room.queueIndex,
    participants: Array.from(room.participants.values()).map(
      ({ jellyfinUserId, jellyfinUsername, joinedAt }) => ({
        jellyfinUserId,
        jellyfinUsername,
        joinedAt,
      })
    ),
    chatLog: room.chatLog,
    playback: { ...playback, positionSeconds: playback.positionSeconds + elapsed },
    settings: room.settings ?? DEFAULT_LISTEN_PARTY_SETTINGS,
    hostId: room.hostId,
    spectrum: room.spectrum ?? null,
  };
}

function broadcast(room: Room, event: ListenPartyEvent): void {
  room.subscribers.forEach(({ send }) => send(event));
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

export function createRoom(queue: ListenPartyTrack[], queueIndex: number, hostId?: string,
  settings = DEFAULT_LISTEN_PARTY_SETTINGS, spectrum: SharedSpectrum | null = null): ListenPartyRoomSnapshot {
  const roomCode = generateRoomCode();
  const now = Date.now();
  // Clamp against the stored (truncated) queue, not the caller's — an index
  // past MAX_QUEUE_LENGTH would otherwise point past the end of room.queue.
  const storedQueue = queue.slice(0, MAX_QUEUE_LENGTH);

  const room: Room = {
    roomCode,
    queue: storedQueue,
    queueIndex: clampQueueIndex(queueIndex, storedQueue.length),
    createdAt: now,
    lastActivityAt: now,
    participants: new Map(),
    playback: { isPlaying: true, positionSeconds: 0, updatedAt: now, updatedBy: "" },
    settings,
    chatLog: [],
    subscribers: new Map(),
    emptyRoomTimer: null,
    hostId,
    spectrum,
  };

  rooms.set(roomCode, room);
  scheduleEmptyRoomCheck(room);
  return toSnapshot(room);
}

export function setRoomSpectrum(roomCode: string, userId: string, settings: SharedSpectrum | null): boolean {
  const room = rooms.get(roomCode);
  if (!room || room.hostId !== userId || !room.participants.has(userId)) return false;
  room.spectrum = settings;
  touch(room);
  broadcast(room, { type: "spectrum", settings });
  return true;
}

export function getRoomSnapshot(roomCode: string): ListenPartyRoomSnapshot | null {
  const room = rooms.get(roomCode);
  return room ? toSnapshot(room) : null;
}

export function isRoomParticipant(roomCode: string, userId: string): boolean {
  return rooms.get(roomCode)?.participants.has(userId) ?? false;
}

export function getRoomControlAccess(roomCode: string, userId: string): "allowed" | "restricted" | "missing" {
  const room = rooms.get(roomCode);
  if (!room || !room.participants.has(userId)) return "missing";
  return canControlListenParty(room.settings ?? DEFAULT_LISTEN_PARTY_SETTINGS, room.hostId, userId) ? "allowed" : "restricted";
}

export function setRoomSettings(roomCode: string, userId: string, settings: ListenPartySettings): boolean {
  const room = rooms.get(roomCode);
  if (!room || room.hostId !== userId || !room.participants.has(userId)) return false;
  room.settings = settings;
  touch(room);
  broadcast(room, { type: "settings", settings, hostId: room.hostId });
  return true;
}

export function getHostSessionPreset(roomCode: string, userId: string): ListenPartyPreset | null {
  const room = rooms.get(roomCode);
  if (!room || room.hostId !== userId || !room.participants.has(userId)) return null;
  return {
    id: `${room.roomCode}-${room.createdAt}`,
    savedAt: Date.now(),
    settings: room.settings ?? DEFAULT_LISTEN_PARTY_SETTINGS,
    queue: room.queue,
    queueIndex: room.queueIndex,
    spectrum: room.spectrum ?? null,
  };
}

export function joinRoom(
  roomCode: string,
  user: { jellyfinUserId: string; jellyfinUsername: string }
): ListenPartyRoomSnapshot | null {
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
      participant: {
        jellyfinUserId: participant.jellyfinUserId,
        jellyfinUsername: participant.jellyfinUsername,
        joinedAt: participant.joinedAt,
      },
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
  for (const [id, subscriber] of room.subscribers) {
    if (subscriber.userId === jellyfinUserId) room.subscribers.delete(id);
  }
  touch(room);
  broadcast(room, { type: "participant-left", jellyfinUserId });

  if (room.hostId === jellyfinUserId && room.participants.size > 0) {
    room.hostId = room.participants.keys().next().value;
    broadcast(room, { type: "settings", settings: room.settings ?? DEFAULT_LISTEN_PARTY_SETTINGS, hostId: room.hostId });
  }
  if (room.participants.size === 0) scheduleEmptyRoomCheck(room);
}

export function subscribeToRoom(
  roomCode: string,
  user: { jellyfinUserId: string; jellyfinUsername: string },
  send: (event: ListenPartyEvent) => void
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
  room.subscribers.set(subscriberId, { userId: user.jellyfinUserId, send });

  return {
    unsubscribe: () => {
      room.subscribers.delete(subscriberId);
      participant.subscriberCount = Math.max(0, participant.subscriberCount - 1);

      if (participant.subscriberCount === 0 && room.participants.get(user.jellyfinUserId) === participant) {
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
  action: { type: ListenPartyActionType; positionSeconds: number }
): ListenPartyPlaybackState | null {
  const room = rooms.get(roomCode);
  if (!room || getRoomControlAccess(roomCode, jellyfinUserId) !== "allowed") return null;

  const state: ListenPartyPlaybackState = {
    isPlaying: action.type === "seek" ? room.playback.isPlaying : action.type === "play",
    positionSeconds: action.positionSeconds,
    updatedAt: Date.now(),
    updatedBy: jellyfinUserId,
  };

  room.playback = state;
  touch(room);
  broadcast(room, { type: "playback", state });
  return state;
}

// Start new tracks from the top while preserving playback for upcoming queue edits.
export function setQueue(
  roomCode: string,
  jellyfinUserId: string,
  queue: ListenPartyTrack[],
  queueIndex: number
): { queue: ListenPartyTrack[]; queueIndex: number } | null {
  const room = rooms.get(roomCode);
  if (!room || getRoomControlAccess(roomCode, jellyfinUserId) !== "allowed") return null;
  if (queue.length === 0) return null;

  const nextQueue = queue.slice(0, MAX_QUEUE_LENGTH);
  const nextIndex = clampQueueIndex(queueIndex, nextQueue.length);
  if (room.queueIndex !== nextIndex || room.queue[room.queueIndex]?.id !== nextQueue[nextIndex].id) {
    room.playback = { isPlaying: true, positionSeconds: 0, updatedAt: Date.now(), updatedBy: jellyfinUserId };
  }
  room.queue = nextQueue;
  room.queueIndex = nextIndex;
  touch(room);
  broadcast(room, { type: "queue", queue: room.queue, queueIndex: room.queueIndex });
  return { queue: room.queue, queueIndex: room.queueIndex };
}

export function addChatMessage(
  roomCode: string,
  user: { jellyfinUserId: string; jellyfinUsername: string },
  message: string
): ListenPartyChatMessage | null {
  const room = rooms.get(roomCode);
  if (!room || !room.participants.has(user.jellyfinUserId)) return null;

  const chatMessage: ListenPartyChatMessage = {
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
if (!globalForListenParty.__vrmListenPartySweepStarted) {
  globalForListenParty.__vrmListenPartySweepStarted = true;
  setInterval(() => {
    const now = Date.now();
    rooms.forEach((room, roomCode) => {
      const idleTooLong = now - room.lastActivityAt > ROOM_IDLE_TTL_MS;
      const tooOld = now - room.createdAt > ROOM_MAX_LIFETIME_MS;
      if (idleTooLong || tooOld) rooms.delete(roomCode);
    });
  }, SWEEP_INTERVAL_MS);
}
