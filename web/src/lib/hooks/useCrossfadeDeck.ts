"use client";

import { useEffect, useRef } from "react";
import { crossfadeGains, crossfadeWindow } from "@/lib/audio/flow";
import type { PlaybackSource } from "@/lib/playback";

type DeckPhase = "loading" | "ready" | "starting" | "mixing" | "failed";

export interface CrossfadeDeck {
  audio: HTMLAudioElement;
  phase: DeckPhase;
  trackId: string;
  entry: number;
  promoted: boolean;
  attempt: number;
  window: number;
  dispose: () => void;
  onFatal?: () => void;
  start?: Promise<boolean>;
}

type MixSettings = { seconds: number; rate: number; strength: number; volume: number; muted: boolean; preservePitch: boolean };
type PlaybackSettings = Pick<MixSettings, "rate" | "volume" | "muted" | "preservePitch">;

export function setDeckLevel(audio: HTMLAudioElement, level: number, muted: boolean) {
  if (audio.volume !== level) audio.volume = level;
  if (audio.muted !== muted) audio.muted = muted;
}

export function resetCrossfadeDeck(deck: CrossfadeDeck | null, failed = false) {
  if (!deck || (deck.phase !== "starting" && deck.phase !== "mixing")) return;
  deck.attempt += 1;
  deck.phase = failed ? "failed" : "ready";
  deck.audio.pause();
  deck.audio.currentTime = 0;
}

export function claimCrossfadeDeck(deck: CrossfadeDeck | null, entry: number, trackId: string): CrossfadeDeck | null {
  if (!deck || deck.promoted || deck.phase !== "mixing" || deck.entry !== entry || deck.trackId !== trackId ||
      deck.audio.paused || deck.audio.ended || deck.audio.readyState < 3) return null;
  deck.promoted = true;
  return deck;
}

export function startPreparedTrack(
  deck: CrossfadeDeck | null,
  outgoing: HTMLAudioElement,
  entry: number,
  trackId: string,
  settings: PlaybackSettings,
): CrossfadeDeck | null {
  if (!outgoing.ended || (outgoing.remote && outgoing.remote.state !== "disconnected") ||
      !deck || deck.promoted || deck.phase !== "ready" || deck.entry !== entry ||
      deck.trackId !== trackId || !deck.audio.paused || deck.audio.ended ||
      deck.audio.readyState < 3 || outgoing.sinkId !== deck.audio.sinkId) return null;
  const incoming = deck.audio;
  incoming.defaultPlaybackRate = settings.rate;
  incoming.playbackRate = settings.rate;
  incoming.preservesPitch = settings.preservePitch;
  setDeckLevel(incoming, settings.volume, settings.muted);
  deck.promoted = true;
  deck.start = incoming.play().then(() => true, () => false);
  return deck;
}

export function mixCrossfadeDeck(deck: CrossfadeDeck | null, outgoing: HTMLAudioElement, settings: MixSettings): number {
  if (!deck || deck.phase === "failed" || deck.phase === "loading") return 1;
  if (outgoing.paused || outgoing.seeking || outgoing.readyState < 3 || (outgoing.remote && outgoing.remote.state !== "disconnected")) {
    resetCrossfadeDeck(deck);
    return 1;
  }

  const incoming = deck.audio;
  // Route both decks to the same output. If the browser cannot prepare it,
  // keep the existing deck and let the regular track handoff handle playback.
  if (outgoing.sinkId !== incoming.sinkId) {
    resetCrossfadeDeck(deck);
    return 1;
  }
  if (!Number.isFinite(outgoing.duration) || !Number.isFinite(incoming.duration) || incoming.duration <= 0) return 1;
  const remaining = outgoing.duration - outgoing.currentTime;

  if (deck.phase === "ready" && incoming.readyState >= 3) {
    const window = crossfadeWindow(settings.seconds, settings.rate, outgoing.duration, incoming.duration);
    if (remaining <= window && remaining > 0.08) {
      deck.phase = "starting";
      const attempt = ++deck.attempt;
      incoming.defaultPlaybackRate = settings.rate;
      incoming.playbackRate = settings.rate;
      incoming.preservesPitch = settings.preservePitch;
      setDeckLevel(incoming, 0, settings.muted);
      void incoming.play().then(() => {
        if (deck.attempt !== attempt || deck.phase !== "starting") return;
        deck.window = Math.min(window, outgoing.duration - outgoing.currentTime);
        if (deck.window <= 0) {
          resetCrossfadeDeck(deck, true);
        } else {
          deck.phase = "mixing";
        }
      }).catch(() => {
        if (deck.attempt === attempt) resetCrossfadeDeck(deck, true);
      });
    }
  }

  if (deck.phase !== "mixing") return 1;
  if (incoming.paused || incoming.ended || incoming.readyState < 3) {
    resetCrossfadeDeck(deck, true);
    return 1;
  }
  if (incoming.playbackRate !== settings.rate) incoming.playbackRate = settings.rate;
  if (incoming.preservesPitch !== settings.preservePitch) incoming.preservesPitch = settings.preservePitch;
  const gains = crossfadeGains(remaining, deck.window, settings.strength);
  setDeckLevel(incoming, settings.volume * gains.incoming, settings.muted);
  return gains.outgoing;
}

export function useCrossfadeDeck(nextTrackId: string | undefined, entry: number | undefined, selection: number, sinkId: string | undefined) {
  const deckRef = useRef<CrossfadeDeck | null>(null);

  useEffect(() => {
    if (!nextTrackId || entry === undefined) return;
    const controller = new AbortController();
    const { signal } = controller;
    const audio = new Audio();
    audio.preload = "auto";
    let hls: import("hls.js").default | undefined;
    const deck: CrossfadeDeck = {
      audio, trackId: nextTrackId, entry, phase: "loading", promoted: false, attempt: 0, window: 0,
      dispose() {
        deck.attempt += 1;
        deck.phase = "failed";
        audio.pause();
        const stream = hls;
        hls = undefined;
        stream?.destroy();
        audio.removeAttribute("src");
        audio.load();
      },
    };
    deckRef.current = deck;

    async function prepare(id: string) {
      const response = await fetch(`/api/jellyfin/playback/${encodeURIComponent(id)}`, { signal });
      if (!response.ok) throw new Error("Could not preload the next track");
      const source = (await response.json()) as PlaybackSource;
      if (sinkId && audio.setSinkId) await audio.setSinkId(sinkId);
      if (signal.aborted) return;

      if (source.isHls && !audio.canPlayType("application/vnd.apple.mpegurl")) {
        const { default: Hls } = await import("hls.js");
        if (signal.aborted) return;
        if (!Hls.isSupported()) throw new Error("Could not preload this audio format");
        hls = new Hls({ enableWorker: true });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            if (deck.promoted) deck.onFatal?.();
            else deck.dispose();
          }
        });
        hls.loadSource(source.url);
        hls.attachMedia(audio);
      } else {
        audio.src = source.url;
      }
      deck.phase = "ready";
    }

    void prepare(nextTrackId).catch(() => {
      if (!signal.aborted) deck.dispose();
    });

    return () => {
      controller.abort();
      if (deckRef.current === deck) deckRef.current = null;
      if (!deck.promoted) deck.dispose();
    };
  }, [nextTrackId, entry, selection, sinkId]);

  return deckRef;
}
