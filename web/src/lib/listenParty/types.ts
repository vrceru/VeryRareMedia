// Client-safe types shared between the listen-party Route Handlers and the
// browser hook. Never import store.ts (server-only) from here or from any
// "use client" file — that would pull node:crypto into a client bundle.

import type { SharedSpectrum } from "@/lib/audio/spectrum";

export interface ListenPartyParticipant {
  jellyfinUserId: string;
  jellyfinUsername: string;
  joinedAt: number;
}

export interface ListenPartySettings {
  name: string;
  description: string;
  controlAccess: "everyone" | "host";
}

// Deliberately structurally identical to MusicPlayerContext's PlayerTrack —
// the room's queue is that same track shape, just named for this module so
// the server layer doesn't import a "use client" file's types.
export interface ListenPartyTrack {
  id: string;
  title: string;
  artistName?: string;
  albumId?: string;
  albumTitle?: string;
  duration?: string;
}

export interface ListenPartyPreset {
  id: string;
  savedAt: number;
  settings: ListenPartySettings;
  queue: ListenPartyTrack[];
  queueIndex: number;
  spectrum: SharedSpectrum | null;
}

export type ListenPartyPresetSummary = Pick<ListenPartyPreset, "id" | "savedAt" | "settings"> & { trackCount: number };

export interface ListenPartyPlaybackState {
  isPlaying: boolean;
  positionSeconds: number;
  updatedAt: number;
  updatedBy: string;
}

export interface ListenPartyChatMessage {
  id: string;
  jellyfinUserId: string;
  jellyfinUsername: string;
  message: string;
  sentAt: number;
}

export interface ListenPartyRoomSnapshot {
  roomCode: string;
  queue: ListenPartyTrack[];
  queueIndex: number;
  participants: ListenPartyParticipant[];
  chatLog: ListenPartyChatMessage[];
  playback: ListenPartyPlaybackState;
  settings: ListenPartySettings;
  hostId?: string;
  spectrum?: SharedSpectrum | null;
}

export type ListenPartyEvent =
  | { type: "state"; room: ListenPartyRoomSnapshot }
  | { type: "participant-joined"; participant: ListenPartyParticipant }
  | { type: "participant-left"; jellyfinUserId: string }
  | { type: "settings"; settings: ListenPartySettings; hostId?: string }
  | { type: "playback"; state: ListenPartyPlaybackState }
  | { type: "spectrum"; settings: SharedSpectrum | null }
  | { type: "queue"; queue: ListenPartyTrack[]; queueIndex: number }
  | { type: "chat"; message: ListenPartyChatMessage };

export type ListenPartyActionType = "play" | "pause" | "seek";
