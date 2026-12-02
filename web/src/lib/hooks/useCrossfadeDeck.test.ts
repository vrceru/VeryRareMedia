import { describe, expect, it, vi } from "vitest";
import { claimCrossfadeDeck, mixCrossfadeDeck, resetCrossfadeDeck, type CrossfadeDeck } from "./useCrossfadeDeck";

const settings = { seconds: 4, rate: 1, strength: 1, volume: 0.8, muted: false, preservePitch: true };

function setup() {
  const incoming = {
    duration: 80, currentTime: 0, readyState: 4, paused: true, ended: false, volume: 1,
    play: vi.fn(async () => { incoming.paused = false; }),
    pause: vi.fn(() => { incoming.paused = true; }),
  };
  const outgoing = { duration: 90, currentTime: 85, readyState: 4, paused: false, seeking: false };
  const audio = outgoing as unknown as HTMLAudioElement;
  const deck: CrossfadeDeck = {
    audio: incoming as unknown as HTMLAudioElement,
    phase: "ready", trackId: "next", entry: 1, promoted: false, attempt: 0, window: 0, dispose: vi.fn(),
  };
  return { incoming, outgoing, audio, deck };
}

describe("crossfade deck handoff", () => {
  it("starts the next track before the current one ends and ramps their levels together", async () => {
    const { incoming, outgoing, audio, deck } = setup();
    expect(mixCrossfadeDeck(deck, audio, settings)).toBe(1);
    expect(incoming.play).not.toHaveBeenCalled();

    outgoing.currentTime = 86;
    expect(mixCrossfadeDeck(deck, audio, settings)).toBe(1);
    expect(incoming.play).toHaveBeenCalledOnce();
    expect(incoming.volume).toBe(0);
    await Promise.resolve();

    outgoing.currentTime = 88;
    expect(mixCrossfadeDeck(deck, audio, settings)).toBe(0.5);
    expect(incoming.volume).toBe(0.4);
    expect(outgoing.paused).toBe(false);
    expect(incoming.paused).toBe(false);

    incoming.currentTime = 4;
    expect(claimCrossfadeDeck(deck, 2, "other")).toBeNull();
    const promoted = claimCrossfadeDeck(deck, 1, "next");
    expect(promoted?.audio).toBe(incoming);
    expect(promoted?.audio.currentTime).toBe(4);
    expect(incoming.play).toHaveBeenCalledOnce();
  });

  it("keeps the outgoing track at full level if the browser rejects overlap", async () => {
    const { incoming, outgoing, audio, deck } = setup();
    incoming.play.mockRejectedValueOnce(new Error("Autoplay blocked"));
    outgoing.currentTime = 86;
    expect(mixCrossfadeDeck(deck, audio, settings)).toBe(1);
    await Promise.resolve();
    await Promise.resolve();

    expect(deck.phase).toBe("failed");
    expect(mixCrossfadeDeck(deck, audio, settings)).toBe(1);
    expect(incoming.paused).toBe(true);
  });

  it("keeps playing normally if the next track is not buffered", () => {
    const { incoming, outgoing, audio, deck } = setup();
    incoming.readyState = 2;
    outgoing.currentTime = 87;
    expect(mixCrossfadeDeck(deck, audio, settings)).toBe(1);
    expect(incoming.play).not.toHaveBeenCalled();
  });

  it("cancels playback of the preloaded track after a manual seek or skip", async () => {
    const { incoming, outgoing, audio, deck } = setup();
    outgoing.currentTime = 87;
    mixCrossfadeDeck(deck, audio, settings);
    resetCrossfadeDeck(deck);
    await Promise.resolve();

    expect(deck.phase).toBe("ready");
    expect(incoming.paused).toBe(true);
    expect(incoming.currentTime).toBe(0);
  });
});
