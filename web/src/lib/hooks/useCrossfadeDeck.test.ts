import { describe, expect, it, vi } from "vitest";
import { claimCrossfadeDeck, mixCrossfadeDeck, resetCrossfadeDeck, startPreparedTrack, type CrossfadeDeck } from "./useCrossfadeDeck";

const settings = { seconds: 4, rate: 1, strength: 1, volume: 0.8, muted: false, preservePitch: true };

function setup() {
  const incoming = {
    duration: 80, currentTime: 0, readyState: 4, paused: true, ended: false, volume: 1, sinkId: "",
    play: vi.fn(async () => { incoming.paused = false; }),
    pause: vi.fn(() => { incoming.paused = true; }),
  };
  const outgoing = { duration: 90, currentTime: 85, readyState: 4, paused: false, seeking: false, ended: false, sinkId: "" };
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
    expect(mixCrossfadeDeck(deck, audio, settings)).toBeCloseTo(Math.SQRT1_2);
    expect(incoming.volume).toBeCloseTo(settings.volume * Math.SQRT1_2);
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

    expect(deck.phase).toBe("ready");
    expect(mixCrossfadeDeck(deck, audio, settings)).toBe(1);
    expect(incoming.paused).toBe(true);
    outgoing.ended = true;
    expect(await startPreparedTrack(deck, audio, 1, "next", settings)?.start).toBe(true);
    expect(incoming.play).toHaveBeenCalledTimes(2);
  });

  it("hands over an overlap that is still starting when the outgoing track ends", async () => {
    const { incoming, outgoing, audio, deck } = setup();
    let finish!: () => void;
    incoming.play.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
    outgoing.currentTime = 86;
    mixCrossfadeDeck(deck, audio, settings);
    outgoing.ended = true;
    const promoted = claimCrossfadeDeck(deck, 1, "next");
    expect(promoted).toBe(deck);
    finish();
    expect(await promoted?.start).toBe(true);
    expect(incoming.play).toHaveBeenCalledOnce();
  });

  it("can apply the fade using routed gain without changing native volume", async () => {
    const { incoming, outgoing, audio, deck } = setup();
    const setLevel = vi.fn();
    outgoing.currentTime = 86;
    mixCrossfadeDeck(deck, audio, { ...settings, setLevel });
    expect(setLevel).toHaveBeenLastCalledWith(incoming, 0, false);
    await deck.start;
    outgoing.currentTime = 88;
    mixCrossfadeDeck(deck, audio, { ...settings, setLevel });
    expect(setLevel).toHaveBeenLastCalledWith(incoming, expect.closeTo(settings.volume * Math.SQRT1_2), false);
    expect(incoming.volume).toBe(1);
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

describe("gapless deck handoff", () => {
  it("plays the prepared element once, at the selected level, only after the outgoing track ends", async () => {
    const { incoming, outgoing, audio, deck } = setup();
    expect(startPreparedTrack(deck, audio, 1, "next", settings)).toBeNull();
    expect(incoming.play).not.toHaveBeenCalled();

    outgoing.ended = true;
    const next = startPreparedTrack(deck, audio, 1, "next", { ...settings, rate: 1.25, muted: true, preservePitch: false });
    expect(next).toBe(deck);
    expect(await next?.start).toBe(true);
    expect(incoming.volume).toBe(0.8);
    expect(deck.audio.playbackRate).toBe(1.25);
    expect(deck.audio.muted).toBe(true);
    expect(deck.audio.preservesPitch).toBe(false);
    expect(startPreparedTrack(deck, audio, 1, "next", settings)).toBeNull();
    expect(incoming.play).toHaveBeenCalledOnce();
  });

  it("leaves normal playback in charge when the prepared track is stale, unbuffered, or on another output", () => {
    const { incoming, outgoing, audio, deck } = setup();
    outgoing.ended = true;
    expect(startPreparedTrack(deck, audio, 2, "next", settings)).toBeNull();
    incoming.readyState = 2;
    expect(startPreparedTrack(deck, audio, 1, "next", settings)).toBeNull();
    incoming.readyState = 4;
    outgoing.sinkId = "headphones";
    expect(startPreparedTrack(deck, audio, 1, "next", settings)).toBeNull();
    expect(incoming.play).not.toHaveBeenCalled();
  });

  it("reports denied playback to the main player without an unhandled rejection", async () => {
    const { incoming, outgoing, audio, deck } = setup();
    outgoing.ended = true;
    incoming.play.mockRejectedValueOnce(new Error("Autoplay blocked"));
    expect(await startPreparedTrack(deck, audio, 1, "next", settings)?.start).toBe(false);
  });
});
