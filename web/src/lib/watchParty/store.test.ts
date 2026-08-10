import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addChatMessage,
  applyPlaybackAction,
  createRoom,
  getRoomSnapshot,
  joinRoom,
  leaveRoom,
  listActiveRooms,
  subscribeToRoom,
} from "@/lib/watchParty/store";

const ALICE = { jellyfinUserId: "alice-id", jellyfinUsername: "alice" };
const BOB = { jellyfinUserId: "bob-id", jellyfinUsername: "bob" };

describe("createRoom", () => {
  it("returns a fresh, paused room with a 6-character code", () => {
    const room = createRoom("item-1");

    expect(room.roomCode).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/);
    expect(room.itemId).toBe("item-1");
    expect(room.participants).toEqual([]);
    expect(room.chatLog).toEqual([]);
    expect(room.playback.isPlaying).toBe(false);
    expect(room.playback.positionSeconds).toBe(0);
  });
});

describe("joinRoom", () => {
  it("returns null for a room that doesn't exist", () => {
    expect(joinRoom("NOPE00", ALICE)).toBeNull();
  });

  it("adds a participant and is idempotent for the same user", () => {
    const { roomCode } = createRoom("item-2");

    const first = joinRoom(roomCode, ALICE);
    expect(first?.participants).toHaveLength(1);
    expect(first?.participants[0].jellyfinUserId).toBe(ALICE.jellyfinUserId);

    const second = joinRoom(roomCode, ALICE);
    expect(second?.participants).toHaveLength(1);
  });

  it("supports multiple distinct participants", () => {
    const { roomCode } = createRoom("item-3");

    joinRoom(roomCode, ALICE);
    const snapshot = joinRoom(roomCode, BOB);

    expect(snapshot?.participants.map((p) => p.jellyfinUserId).sort()).toEqual(
      [ALICE.jellyfinUserId, BOB.jellyfinUserId].sort()
    );
  });
});

describe("leaveRoom", () => {
  it("removes the participant and is a harmless no-op if they were never in it", () => {
    const { roomCode } = createRoom("item-4");
    joinRoom(roomCode, ALICE);

    leaveRoom(roomCode, ALICE.jellyfinUserId);
    expect(getRoomSnapshot(roomCode)?.participants).toEqual([]);

    // Leaving again, or leaving a room that never had you, must not throw.
    expect(() => leaveRoom(roomCode, ALICE.jellyfinUserId)).not.toThrow();
    expect(() => leaveRoom("NOPE00", ALICE.jellyfinUserId)).not.toThrow();
  });
});

describe("applyPlaybackAction", () => {
  it("rejects an action from someone who hasn't joined", () => {
    const { roomCode } = createRoom("item-5");
    expect(applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "play", positionSeconds: 0 })).toBeNull();
  });

  it("applies play/pause/seek from a joined participant", () => {
    const { roomCode } = createRoom("item-6");
    joinRoom(roomCode, ALICE);

    const state = applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "play", positionSeconds: 42 });
    expect(state).toEqual(
      expect.objectContaining({ isPlaying: true, positionSeconds: 42, updatedBy: ALICE.jellyfinUserId })
    );

    const paused = applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "pause", positionSeconds: 50 });
    expect(paused?.isPlaying).toBe(false);
  });

  describe("position projection", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("projects positionSeconds forward while playing, but not while paused", () => {
      const { roomCode } = createRoom("item-7");
      joinRoom(roomCode, ALICE);
      applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "play", positionSeconds: 10 });

      vi.advanceTimersByTime(5000);
      const playing = getRoomSnapshot(roomCode);
      expect(playing?.playback.positionSeconds).toBeCloseTo(15, 0);

      applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "pause", positionSeconds: 15 });
      vi.advanceTimersByTime(5000);
      const paused = getRoomSnapshot(roomCode);
      expect(paused?.playback.positionSeconds).toBe(15);
    });
  });
});

describe("addChatMessage", () => {
  it("rejects a message from someone who hasn't joined", () => {
    const { roomCode } = createRoom("item-8");
    expect(addChatMessage(roomCode, ALICE, "hi")).toBeNull();
  });

  it("appends a message visible in the room snapshot", () => {
    const { roomCode } = createRoom("item-9");
    joinRoom(roomCode, ALICE);

    const message = addChatMessage(roomCode, ALICE, "hello there");
    expect(message?.message).toBe("hello there");
    expect(getRoomSnapshot(roomCode)?.chatLog).toHaveLength(1);
  });
});

describe("listActiveRooms", () => {
  it("excludes rooms with nobody in them, and rooms that don't exist at all", () => {
    createRoom("item-lobby-empty");
    const before = listActiveRooms();
    expect(before.some((r) => r.itemId === "item-lobby-empty")).toBe(false);
  });

  it("lists a room once someone has actually joined it, with an accurate participant count", () => {
    const { roomCode } = createRoom("item-lobby-1");
    joinRoom(roomCode, ALICE);
    joinRoom(roomCode, BOB);

    const summary = listActiveRooms().find((r) => r.roomCode === roomCode);
    expect(summary).toEqual(
      expect.objectContaining({ roomCode, itemId: "item-lobby-1", participantCount: 2 })
    );
  });

  it("drops a room from the list once its last participant leaves", () => {
    const { roomCode } = createRoom("item-lobby-2");
    joinRoom(roomCode, ALICE);
    leaveRoom(roomCode, ALICE.jellyfinUserId);

    expect(listActiveRooms().some((r) => r.roomCode === roomCode)).toBe(false);
  });
});

describe("subscribeToRoom", () => {
  it("refuses to subscribe someone who hasn't joined", () => {
    const { roomCode } = createRoom("item-10");
    expect(subscribeToRoom(roomCode, ALICE, () => {})).toBeNull();
  });

  it("broadcasts playback and chat events to a subscribed participant", () => {
    const { roomCode } = createRoom("item-11");
    joinRoom(roomCode, ALICE);

    const events: unknown[] = [];
    const subscription = subscribeToRoom(roomCode, ALICE, (event) => events.push(event));
    expect(subscription).not.toBeNull();

    applyPlaybackAction(roomCode, ALICE.jellyfinUserId, { type: "play", positionSeconds: 0 });
    addChatMessage(roomCode, ALICE, "sync test");

    expect(events).toEqual([
      expect.objectContaining({ type: "playback" }),
      expect.objectContaining({ type: "chat" }),
    ]);

    subscription?.unsubscribe();
  });
});
