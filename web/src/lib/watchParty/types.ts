// Client-safe types shared between the watch-party Route Handlers and the
// browser hook. Never import store.ts (server-only) from here or from any
// "use client" file — that would pull node:crypto into a client bundle.

export interface WatchPartyParticipant {
  jellyfinUserId: string;
  jellyfinUsername: string;
  joinedAt: number;
}

export interface WatchPartyPlaybackState {
  isPlaying: boolean;
  positionSeconds: number;
  updatedAt: number;
  updatedBy: string;
}

export interface WatchPartyChatMessage {
  id: string;
  jellyfinUserId: string;
  jellyfinUsername: string;
  message: string;
  sentAt: number;
}

export interface WatchPartyRoomSnapshot {
  roomCode: string;
  itemId: string;
  participants: WatchPartyParticipant[];
  chatLog: WatchPartyChatMessage[];
  playback: WatchPartyPlaybackState;
}

export type WatchPartyEvent =
  | { type: "state"; room: WatchPartyRoomSnapshot }
  | { type: "participant-joined"; participant: WatchPartyParticipant }
  | { type: "participant-left"; jellyfinUserId: string }
  | { type: "playback"; state: WatchPartyPlaybackState }
  | { type: "chat"; message: WatchPartyChatMessage };

export type WatchPartyActionType = "play" | "pause" | "seek";

// For the room lobby — a lightweight listing, not a full snapshot (no chat
// log or participant identities, just enough to render a browsable list).
export interface WatchPartyRoomSummary {
  roomCode: string;
  itemId: string;
  participantCount: number;
  createdAt: number;
}
