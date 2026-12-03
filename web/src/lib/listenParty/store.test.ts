import { describe, expect, it } from "vitest";
import {
  addChatMessage,
  applyPlaybackAction,
  createRoom,
  getRoomSnapshot,
  joinRoom,
  leaveRoom,
  setQueue,
  setRoomSettings,
  setRoomSpectrum,
  subscribeToRoom,
} from "@/lib/listenParty/store";
import type { ListenPartyTrack } from "@/lib/listenParty/types";
import { sharedSpectrumFrom } from "@/lib/audio/spectrum";

const ALICE = { jellyfinUserId: "alice-id", jellyfinUsername: "alice" };
const BOB = { jellyfinUserId: "bob-id", jellyfinUsername: "bob" };

function track(id: string, title: string): ListenPartyTrack {
  return { id, title };
}

describe("room Spectrum", () => {
  it("allows only a joined host to set the scene and includes it in reconnect snapshots", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0, ALICE.jellyfinUserId);
    const guest = { jellyfinUserId: "guest-id", jellyfinUsername: "guest" };
    const scene = sharedSpectrumFrom({ scene: "hyperspace", quality: "high", reducedMotion: true });
    expect(scene).not.toHaveProperty("quality");
    expect(scene).not.toHaveProperty("reducedMotion");
    expect(setRoomSpectrum(roomCode, ALICE.jellyfinUserId, scene)).toBe(false);
    joinRoom(roomCode, ALICE);
    joinRoom(roomCode, guest);
    expect(setRoomSpectrum(roomCode, guest.jellyfinUserId, scene)).toBe(false);
    expect(setRoomSpectrum(roomCode, ALICE.jellyfinUserId, scene)).toBe(true);
    expect(getRoomSnapshot(roomCode)?.spectrum).toEqual(scene);
    expect(setRoomSpectrum(roomCode, ALICE.jellyfinUserId, null)).toBe(true);
    expect(getRoomSnapshot(roomCode)?.spectrum).toBeNull();
  });
});

describe("createRoom", () => {
  it("seeds the room with the given queue and starts playing from queueIndex", () => {
    const queue = [track("t1", "One"), track("t2", "Two")];
    const room = createRoom(queue, 1);

    expect(room.queue).toEqual(queue);
    expect(room.queueIndex).toBe(1);
    expect(room.playback.isPlaying).toBe(true);
    // isPlaying starts true immediately, so the snapshot's forward
    // projection has already elapsed a hair of real time by the time this
    // assertion runs — assert "effectively zero", not exact equality.
    expect(room.playback.positionSeconds).toBeCloseTo(0, 1);
  });

  it("clamps an out-of-range queueIndex into bounds", () => {
    const queue = [track("t1", "One"), track("t2", "Two")];

    expect(createRoom(queue, 99).queueIndex).toBe(1);
    expect(createRoom(queue, -5).queueIndex).toBe(0);
  });

  // A non-finite index would sail through Math.max/Math.min as NaN and land
  // in the room, where every client would index its queue with it and find
  // nothing — a permanently wedged room, from one bad request body.
  it("coerces a non-finite or fractional queueIndex to a usable one", () => {
    const queue = [track("t1", "One"), track("t2", "Two")];

    expect(createRoom(queue, Number.NaN).queueIndex).toBe(0);
    expect(createRoom(queue, Number.POSITIVE_INFINITY).queueIndex).toBe(1);
    expect(createRoom(queue, Number.NEGATIVE_INFINITY).queueIndex).toBe(0);
    expect(createRoom(queue, 1.7).queueIndex).toBe(1);
  });
});

describe("applyPlaybackAction", () => {
  it("rejects an action from someone who hasn't joined", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    expect(applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "pause", positionSeconds: 0 })).toBeNull();
  });

  it("applies a play/pause/seek action from a joined participant", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    joinRoom(roomCode, ALICE);

    const state = applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "seek", positionSeconds: 30 });
    expect(state).toEqual(expect.objectContaining({ isPlaying: true, positionSeconds: 30 }));
  });

  it("seeks without restarting a paused session", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    joinRoom(roomCode, ALICE);
    applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "pause", positionSeconds: 10 });
    expect(applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "seek", positionSeconds: 60 }))
      .toMatchObject({ isPlaying: false, positionSeconds: 60 });
  });
});

describe("room control and membership", () => {
  const hostOnly = { name: "Late night", description: "Listening through an album", controlAccess: "host" } as const;

  it("enforces host-only controls and applies updated settings to participants", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0, ALICE.jellyfinUserId, hostOnly);
    joinRoom(roomCode, ALICE);
    expect(joinRoom(roomCode, BOB)?.settings).toEqual(hostOnly);
    expect(applyPlaybackAction(roomCode, BOB.jellyfinUserId, { type: "pause", positionSeconds: 5 })).toBeNull();
    expect(setQueue(roomCode, BOB.jellyfinUserId, [track("t2", "Two")], 0)).toBeNull();
    expect(setRoomSettings(roomCode, BOB.jellyfinUserId, { ...hostOnly, controlAccess: "everyone" })).toBe(false);
    expect(setRoomSettings(roomCode, ALICE.jellyfinUserId, { ...hostOnly, controlAccess: "everyone" })).toBe(true);
    expect(setQueue(roomCode, BOB.jellyfinUserId, [track("t2", "Two")], 0)?.queue[0].id).toBe("t2");
  });

  it("transfers host control on departure and stops sending events to the former participant", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0, ALICE.jellyfinUserId, hostOnly);
    expect(subscribeToRoom(roomCode, BOB, () => {})).toBeNull();
    joinRoom(roomCode, ALICE);
    joinRoom(roomCode, BOB);
    const formerHostEvents: string[] = [];
    const newHostEvents: string[] = [];
    const unsubAlice = subscribeToRoom(roomCode, ALICE, (event) => formerHostEvents.push(event.type));
    const unsubBob = subscribeToRoom(roomCode, BOB, (event) => newHostEvents.push(event.type));
    leaveRoom(roomCode, ALICE.jellyfinUserId);
    expect(getRoomSnapshot(roomCode)?.hostId).toBe(BOB.jellyfinUserId);
    expect(formerHostEvents).toEqual([]);
    expect(newHostEvents).toEqual(["participant-left", "settings"]);
    expect(applyPlaybackAction(roomCode, BOB.jellyfinUserId, { type: "pause", positionSeconds: 5 })?.isPlaying).toBe(false);
    unsubAlice?.unsubscribe();
    unsubBob?.unsubscribe();
    leaveRoom(roomCode, BOB.jellyfinUserId);
  });
});

describe("setQueue", () => {
  it("rejects a queue change from someone who hasn't joined", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    expect(setQueue(roomCode, ALICE.jellyfinUserId, [track("t2", "Two")], 0)).toBeNull();
  });

  it("rejects an empty queue", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    joinRoom(roomCode, ALICE);
    expect(setQueue(roomCode, ALICE.jellyfinUserId, [], 0)).toBeNull();
  });

  it("replaces the queue/index and resets playback to the top of the new track", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    joinRoom(roomCode, ALICE);
    applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "seek", positionSeconds: 90 });

    const newQueue = [track("t1", "One"), track("t2", "Two"), track("t3", "Three")];
    const result = setQueue(roomCode, ALICE.jellyfinUserId, newQueue, 2);

    expect(result).toEqual({ queue: newQueue, queueIndex: 2 });

    const snapshot = getRoomSnapshot(roomCode);
    expect(snapshot?.queueIndex).toBe(2);
    expect(snapshot?.playback.isPlaying).toBe(true);
    expect(snapshot?.playback.positionSeconds).toBeCloseTo(0, 1);
  });

  it("coerces a non-finite queueIndex rather than storing NaN in the room", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    joinRoom(roomCode, ALICE);

    const queue = [track("t1", "One"), track("t2", "Two")];
    expect(setQueue(roomCode, ALICE.jellyfinUserId, queue, Number.NaN)?.queueIndex).toBe(0);
    expect(getRoomSnapshot(roomCode)?.queueIndex).toBe(0);
  });

  it("keeps the current playback state when only the upcoming queue changes", () => {
    const first = track("t1", "One");
    const { roomCode } = createRoom([first, track("t2", "Two")], 0);
    joinRoom(roomCode, ALICE);
    applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "pause", positionSeconds: 42 });

    setQueue(roomCode, ALICE.jellyfinUserId, [first, track("t3", "Three")], 0);

    expect(getRoomSnapshot(roomCode)?.playback).toMatchObject({
      isPlaying: false,
      positionSeconds: 42,
    });
  });
});

describe("addChatMessage", () => {
  it("rejects a message from someone who hasn't joined", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    expect(addChatMessage(roomCode, ALICE, "hi")).toBeNull();
  });

  it("appends a message visible in the room snapshot", () => {
    const { roomCode } = createRoom([track("t1", "One")], 0);
    joinRoom(roomCode, ALICE);

    expect(addChatMessage(roomCode, ALICE, "nice track")?.message).toBe("nice track");
    expect(getRoomSnapshot(roomCode)?.chatLog).toHaveLength(1);
  });
});
