"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { reportPlaybackEvent, type PlaybackSource } from "@/lib/playback";
import { FLAT_STUDIO_EQ, isStudioStream } from "@/lib/audio/studio";
import { validStudioLoop, type StudioLoopRange } from "@/lib/audio/studioRecipe";
import { StudioProcessor } from "@/lib/audio/studioProcessor";
import { claimCrossfadeDeck, mixCrossfadeDeck, resetCrossfadeDeck, setDeckLevel, startPreparedTrack, useCrossfadeDeck, type CrossfadeDeck } from "@/lib/hooks/useCrossfadeDeck";
import {
  emptyMusicQueue,
  removeUpcomingMusic,
  reorderUpcomingMusic,
  selectMusicQueueIndex,
  startMusicQueue,
  toggleMusicShuffle,
} from "@/lib/musicQueue";

export type RepeatMode = "off" | "all" | "one";

export interface PlayerTrack {
  id: string;
  title: string;
  artistName?: string;
  albumId?: string;
  albumTitle?: string;
  duration?: string;
  isFavorite?: boolean;
}

const RESTART_THRESHOLD_SECONDS = 3;
export function useMusicPlayback(sinkId?: string) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const playRequested = useRef(false);
  const sourceAttached = useRef(false);
  const pendingSeek = useRef<number | null>(null);
  const promotedDeck = useRef<CrossfadeDeck | null>(null);
  const [audioElementVersion, setAudioElementVersion] = useState(0);
  const [state, setState] = useState(emptyMusicQueue<PlayerTrack>);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [recentlyPlayed, setRecentlyPlayed] = useState<PlayerTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [volume, setVolumeState] = useState(70);
  const [isMuted, setIsMuted] = useState(false);
  const [studioEnabled, setStudioEnabled] = useState(false);
  const [studioRate, setStudioRate] = useState(1);
  const [preservePitch, setPreservePitch] = useState(true);
  const [studioGains, setStudioGains] = useState<readonly number[]>(FLAT_STUDIO_EQ);
  const [studioBass, setStudioBass] = useState(0);
  const [studioWidth, setStudioWidth] = useState(0);
  const [studioToneStatus, setStudioToneStatus] = useState<"off" | "ready" | "unavailable">("off");
  const [studioLocalSource, setStudioLocalSource] = useState(false);
  const [loopSelection, setLoopSelection] = useState<{ selection: number; range: StudioLoopRange } | null>(null);
  const studioProcessor = useRef<StudioProcessor | null>(null);
  const [flowEnabled, setFlowEnabled] = useState(false);
  const [flowUsesWebAudio, setFlowUsesWebAudio] = useState(false);
  const [flowSupported, setFlowSupported] = useState(true);
  const [flowSeconds, setFlowSeconds] = useState(3);
  const [flowStrength, setFlowStrength] = useState(100);

  async function toggleStudio() {
    setStudioEnabled(!studioEnabled);
    if (studioEnabled) return;
    if (typeof AudioContext === "undefined") {
      setStudioToneStatus("unavailable");
      return;
    }
    try {
      studioProcessor.current ??= new StudioProcessor(new AudioContext());
      const processor = studioProcessor.current;
      await Promise.all([processor.resume(), processor.setOutput(sinkId ?? "")]);
      if (studioProcessor.current === processor) setStudioToneStatus("ready");
    } catch {
      setStudioToneStatus("unavailable");
    }
  }

  async function setStudioOutput(id: string) {
    if (studioToneStatus === "ready" || flowUsesWebAudio) await studioProcessor.current?.setOutput(id);
  }

  useEffect(() => () => {
    studioProcessor.current?.close();
    studioProcessor.current = null;
  }, []);

  useEffect(() => {
    studioProcessor.current?.update({ gains: studioGains, bass: studioBass, width: studioWidth }, studioEnabled);
  }, [studioGains, studioBass, studioWidth, studioEnabled, studioToneStatus]);

  function setVolume(value: number) {
    if (!Number.isFinite(value)) return;
    setVolumeState(Math.max(0, Math.min(100, value)));
    if (value > 0) setIsMuted(false);
  }

  function setPlaybackLevel(audio: HTMLAudioElement, level: number, muted: boolean) {
    if (!studioProcessor.current?.setLevel(audio, level, muted)) setDeckLevel(audio, level, muted);
  }

  async function toggleFlow() {
    if (flowEnabled) {
      resetCrossfadeDeck(crossfadeDeck.current);
      setFlowEnabled(false);
      return;
    }
    const probe = new Audio();
    probe.volume = 0.5;
    if (probe.volume === 0.5) {
      setFlowUsesWebAudio(false);
      setFlowEnabled(true);
      return;
    }
    try {
      studioProcessor.current ??= new StudioProcessor(new AudioContext());
      const processor = studioProcessor.current;
      await Promise.all([processor.resume(), processor.setOutput(sinkId ?? "")]);
      if (studioProcessor.current !== processor) return;
      setFlowUsesWebAudio(true);
      setFlowEnabled(true);
    } catch {
      setFlowSupported(false);
    }
  }

  const { tracks, order, index: queueIndex, selection, shuffle } = state;
  const queue = useMemo(() => order.map((index) => tracks[index]), [order, tracks]);
  const currentTrack = queue[queueIndex] ?? null;
  const upNext = order.slice(queueIndex + 1).map((entry) => ({ entry, track: tracks[entry] }));
  const nextIndex = queueIndex + 1 < queue.length ? queueIndex + 1 : repeatMode === "all" ? 0 : -1;
  const canPrepareNext = repeatMode !== "one" && !!currentTrack;
  const studioLoop = loopSelection?.selection === selection ? loopSelection.range : null;
  const canCrossfade = canPrepareNext && flowEnabled && flowStrength > 0 && !studioLoop;
  const crossfadeDeck = useCrossfadeDeck(canPrepareNext ? queue[nextIndex]?.id : undefined, order[nextIndex], selection, sinkId);
  const playbackRate = studioEnabled ? studioRate : 1;
  const shouldPreservePitch = !studioEnabled || preservePitch;
  const studioUsesTone = studioEnabled && studioToneStatus === "ready" && (studioBass > 0 || studioWidth > 0 || studioGains.some(Boolean));

  const applyAudioSettings = useEffectEvent((audio: HTMLAudioElement) => {
    if (audio.defaultPlaybackRate !== playbackRate) audio.defaultPlaybackRate = playbackRate;
    if (audio.playbackRate !== playbackRate) audio.playbackRate = playbackRate;
    if (audio.preservesPitch !== shouldPreservePitch) audio.preservesPitch = shouldPreservePitch;

    const deck = crossfadeDeck.current;
    const processor = studioProcessor.current;
    processor?.retain(audio, deck?.audio);
    const inRoom = new URLSearchParams(window.location.search).has("party");
    if (processor && (studioUsesTone || (canCrossfade && flowUsesWebAudio && !inRoom))) {
      for (const element of [audio, deck?.audio]) {
        if (element && (!element.remote || element.remote.state === "disconnected") &&
            isStudioStream(element.currentSrc || element.src, window.location.origin)) {
          try {
            processor.attach(element);
          } catch {
            // A rejected attachment leaves the element on its native output.
          }
        }
      }
    }
    const useOverlap = canCrossfade && sourceAttached.current && deck && !inRoom &&
      (!flowUsesWebAudio || (processor?.has(audio) && processor.has(deck.audio)));
    if (!useOverlap) resetCrossfadeDeck(deck);
    const gain = useOverlap ? mixCrossfadeDeck(deck, audio, {
      seconds: flowSeconds, rate: playbackRate, strength: flowStrength / 100,
      volume: volume / 100, muted: isMuted, preservePitch: shouldPreservePitch,
      setLevel: setPlaybackLevel,
    }) : 1;
    setPlaybackLevel(audio, (volume / 100) * gain, isMuted);
  });

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.ended) applyAudioSettings(audio);
    if ((!canCrossfade && !studioLoop) || !isPlaying) return;

    let frame: number;
    const tick = () => {
      if (sourceAttached.current && !audio.ended) {
        if (canCrossfade) applyAudioSettings(audio);
        if (studioLoop) enforceStudioLoop(audio);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [volume, isMuted, playbackRate, shouldPreservePitch, canCrossfade, flowUsesWebAudio, flowSeconds, flowStrength, isPlaying, selection, sinkId, studioUsesTone, audioElementVersion, studioLoop]);

  const [displayedSelection, setDisplayedSelection] = useState(selection);
  if (displayedSelection !== selection) {
    setDisplayedSelection(selection);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackError(null);
  }

  function beginSelection() {
    resetCrossfadeDeck(crossfadeDeck.current);
    playRequested.current = true;
    sourceAttached.current = false;
    pendingSeek.current = null;
    setIsPlaying(true);
  }

  function playQueue(next: PlayerTrack[], index = 0) {
    if (next.length === 0) return;
    beginSelection();
    const seed = Math.floor(Math.random() * 2 ** 32);
    setState((previous) => startMusicQueue(previous, next, index, seed));
  }

  function playShuffledQueue(next: PlayerTrack[]) {
    if (next.length === 0) return;
    beginSelection();
    const first = Math.floor(Math.random() * next.length);
    const seed = Math.floor(Math.random() * 2 ** 32);
    setState((previous) => startMusicQueue({ ...previous, shuffle: true }, next, first, seed));
  }

  function syncQueue(next: PlayerTrack[], index = 0) {
    if (next.length === 0) return;
    if (queueIndex === index && queue.length === next.length &&
        queue.every((track, position) => track.id === next[position].id)) return;

    // Queue edits from the room should leave the current audio and position alone.
    const keepPlaying = queueIndex === index && currentTrack?.id === next[index]?.id;
    if (!keepPlaying) beginSelection();
    setState((previous) => {
      const synced = startMusicQueue(previous, next, index, 0, true);
      return keepPlaying ? { ...synced, selection: previous.selection } : synced;
    });
  }

  function playTrack(track: PlayerTrack, context?: PlayerTrack[], position?: number) {
    const index = position ?? context?.findIndex((item) => item.id === track.id) ?? -1;
    if (context?.[index]?.id === track.id) {
      playQueue(context, index);
    } else {
      playQueue([track]);
    }
  }

  function play() {
    void studioProcessor.current?.resume().catch(() => {});
    playRequested.current = true;
    setIsPlaying(true);
    if (playbackError && !sourceAttached.current) {
      selectIndex(queueIndex);
    } else if (sourceAttached.current) {
      void audioRef.current?.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        playRequested.current = false;
        setIsPlaying(false);
        setPlaybackError("Couldn't start audio. Press play to try again.");
      });
    }
  }

  function pausePlayback() {
    resetCrossfadeDeck(crossfadeDeck.current);
    playRequested.current = false;
    setIsPlaying(false);
    audioRef.current?.pause();
  }

  function togglePlayPause() {
    if (!currentTrack) return;
    if (playRequested.current) pausePlayback();
    else play();
  }

  function isCurrentQueueTrack(track: PlayerTrack, context: PlayerTrack[] | undefined, index: number) {
    if (currentTrack?.id !== track.id) return false;
    if (!context || context.filter((item) => item.id === track.id).length <= 1) return true;
    const sameContext = tracks.length === context.length &&
      tracks.every((item, position) => context[position].id === item.id);
    return sameContext && order[queueIndex] === index;
  }

  function seekTo(seconds: number) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    resetCrossfadeDeck(crossfadeDeck.current);
    if (!sourceAttached.current || audio.readyState === 0) {
      pendingSeek.current = Math.max(0, seconds);
      return;
    }
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration || seconds));
    setCurrentTime(audio.currentTime);
  }

  function selectIndex(index: number) {
    if (index < 0 || index >= queue.length) return;
    beginSelection();
    setState((previous) => selectMusicQueueIndex(previous, index));
  }

  function changeStudioLoop(range: StudioLoopRange | null): boolean {
    if (!range) {
      setLoopSelection(null);
      return true;
    }
    const audio = audioRef.current;
    if (!audio || !sourceAttached.current || !validStudioLoop(range, audio.duration) ||
        new URLSearchParams(window.location.search).has("party")) return false;

    setLoopSelection({ selection, range });
    seekTo(range.start);
    return true;
  }

  const enforceStudioLoop = useEffectEvent((audio: HTMLAudioElement) => {
    if (studioLoop && !audio.paused && !audio.seeking && audio.currentTime >= studioLoop.end &&
        !new URLSearchParams(window.location.search).has("party")) {
      audio.currentTime = studioLoop.start;
      setCurrentTime(studioLoop.start);
    }
  });

  function skipNext() {
    selectIndex(nextIndex);
  }

  function skipPrev() {
    if (!currentTrack) return;
    if ((audioRef.current?.currentTime ?? 0) >= RESTART_THRESHOLD_SECONDS || queueIndex === 0) {
      seekTo(0);
    } else {
      selectIndex(queueIndex - 1);
    }
  }

  const onEnded = useEffectEvent(() => {
    if (studioLoop && !new URLSearchParams(window.location.search).has("party")) {
      seekTo(studioLoop.start);
      play();
    } else if (repeatMode === "one") {
      seekTo(0);
      play();
    } else if (nextIndex >= 0) {
      const next = queue[nextIndex];
      const outgoing = audioRef.current;
      const entry = order[nextIndex];
      const deck = canPrepareNext && next && outgoing &&
        (!outgoing.remote || outgoing.remote.state === "disconnected") &&
        !new URLSearchParams(window.location.search).has("party")
        ? (canCrossfade ? claimCrossfadeDeck(crossfadeDeck.current, entry, next.id) : null) ??
          startPreparedTrack(crossfadeDeck.current, outgoing, entry, next.id, {
            rate: playbackRate, volume: volume / 100, muted: isMuted, preservePitch: shouldPreservePitch,
            setLevel: setPlaybackLevel,
          })
        : null;
      if (deck) {
        // Give the existing incoming element to the player. Its stream and
        // clock keep running across the queue change.
        crossfadeDeck.current = null;
        promotedDeck.current = deck;
        audioRef.current = deck.audio;
        setPlaybackLevel(deck.audio, volume / 100, isMuted);
        setAudioElementVersion((version) => version + 1);
      }
      selectIndex(nextIndex);
    } else {
      playRequested.current = false;
      setIsPlaying(false);
    }
  });

  const onTrackStarted = useEffectEvent((trackId: string) => {
    if (currentTrack?.id !== trackId) return;
    setRecentlyPlayed((previous) => [
      currentTrack,
      ...previous.filter((track) => track.id !== trackId),
    ].slice(0, 20));
  });

  const trackId = currentTrack?.id;
  useEffect(() => {
    if (!audioRef.current || !trackId) return;
    let audio: HTMLAudioElement = audioRef.current;

    const controller = new AbortController();
    const { signal } = controller;
    let hls: import("hls.js").default | undefined;
    let started = false;
    const promoted = promotedDeck.current;
    promotedDeck.current = null;
    const reuseDeck = promoted?.trackId === trackId && promoted.audio === audio ? promoted : null;
    if (promoted && !reuseDeck) promoted.dispose();

    function fail(message: string, retrySource = true) {
      if (signal.aborted) return;
      playRequested.current = false;
      if (retrySource) sourceAttached.current = false;
      setPlaybackError(message);
      setIsPlaying(false);
      audio?.pause();
    }

    async function attach(element: HTMLAudioElement, id: string) {
      const response = await fetch(`/api/jellyfin/playback/${encodeURIComponent(id)}`, { signal });
      if (!response.ok) {
        fail(response.status === 404
          ? "This track has no playable audio file on the server."
          : "The media server couldn't start this track.");
        return;
      }

      const source = (await response.json()) as PlaybackSource;
      if (signal.aborted) return;
      const localSource = isStudioStream(source.url, window.location.origin);
      setStudioLocalSource(localSource);
      if (studioProcessor.current?.has(element) && !localSource) {
        // A Web Audio-bound element can output silence for external streams.
        // Switch to an untouched element before attaching that source.
        const replacement = new Audio();
        if (element.sinkId && replacement.setSinkId) await replacement.setSinkId(element.sinkId);
        if (signal.aborted) return;
        unbind(element);
        studioProcessor.current.retain(replacement);
        audio = replacement;
        element = replacement;
        audioRef.current = replacement;
        bind(replacement);
        setAudioElementVersion((version) => version + 1);
      }
      if (source.isHls && !element.canPlayType("application/vnd.apple.mpegurl")) {
        const { default: Hls } = await import("hls.js");
        if (signal.aborted) return;
        if (!Hls.isSupported()) {
          fail("This browser can't play the format the server offered.");
          return;
        }
        hls = new Hls({ enableWorker: true });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) fail("The stream stopped unexpectedly.");
        });
        hls.loadSource(source.url);
        hls.attachMedia(element);
      } else {
        element.src = source.url;
      }

      sourceAttached.current = true;
      applyAudioSettings(element);
      if (playRequested.current) {
        try {
          await element.play();
        } catch (error) {
          if (error instanceof DOMException && error.name === "AbortError") return;
          fail("Couldn't start audio. Press play to try again.", false);
        }
      }
    }

    function onPlaying() {
      if (!audio || !trackId || audio.paused || !sourceAttached.current) return;
      playRequested.current = true;
      setIsPlaying(true);
      setPlaybackError(null);
      if (!started) {
        started = true;
        onTrackStarted(trackId);
        reportPlaybackEvent(trackId, "start", audio.currentTime);
      } else {
        reportPlaybackEvent(trackId, "progress", audio.currentTime);
      }
    }

    function onPause() {
      if (!audio || !trackId || !audio.paused || audio.ended || !sourceAttached.current) return;
      resetCrossfadeDeck(crossfadeDeck.current);
      playRequested.current = false;
      setIsPlaying(false);
      if (started) reportPlaybackEvent(trackId, "progress", audio.currentTime, true);
    }

    function onTimeUpdate() {
      if (audio && sourceAttached.current) {
        if (!audio.ended) applyAudioSettings(audio);
        enforceStudioLoop(audio);
        setCurrentTime(audio.currentTime);
      }
    }

    function onDurationChange() {
      if (audio && sourceAttached.current && Number.isFinite(audio.duration)) setDuration(audio.duration);
    }

    function onLoadedMetadata() {
      if (!audio || !sourceAttached.current) return;
      onDurationChange();
      if (pendingSeek.current !== null) {
        audio.currentTime = Math.min(pendingSeek.current, audio.duration || pendingSeek.current);
        pendingSeek.current = null;
      }
      applyAudioSettings(audio);
    }

    function onAudioEnded() {
      if (audio?.ended && sourceAttached.current) onEnded();
    }

    function onError() {
      if (audio?.error && sourceAttached.current) fail("Playback failed.");
    }

    function bind(element: HTMLAudioElement) {
      element.addEventListener("playing", onPlaying);
      element.addEventListener("pause", onPause);
      element.addEventListener("timeupdate", onTimeUpdate);
      element.addEventListener("durationchange", onDurationChange);
      element.addEventListener("loadedmetadata", onLoadedMetadata);
      element.addEventListener("ended", onAudioEnded);
      element.addEventListener("error", onError);
    }

    function unbind(element: HTMLAudioElement) {
      element.removeEventListener("playing", onPlaying);
      element.removeEventListener("pause", onPause);
      element.removeEventListener("timeupdate", onTimeUpdate);
      element.removeEventListener("durationchange", onDurationChange);
      element.removeEventListener("loadedmetadata", onLoadedMetadata);
      element.removeEventListener("ended", onAudioEnded);
      element.removeEventListener("error", onError);
    }

    bind(audio);
    const interval = setInterval(() => {
      if (started && !audio.paused) reportPlaybackEvent(trackId, "progress", audio.currentTime);
    }, 10_000);

    if (reuseDeck) {
      setStudioLocalSource(isStudioStream(audio.currentSrc || audio.src, window.location.origin));
      reuseDeck.onFatal = () => fail("The stream stopped unexpectedly.");
      sourceAttached.current = true;
      onLoadedMetadata();
      setCurrentTime(audio.currentTime);
      if (!playRequested.current) {
        audio.pause();
      } else if (reuseDeck.start) {
        void reuseDeck.start.then((playing) => {
          if (signal.aborted || !playRequested.current) return;
          if (playing) {
            if (!started) onPlaying();
          } else {
            fail("Couldn't start audio. Press play to try again.", false);
          }
        });
      } else {
        onPlaying();
      }
    } else {
      void attach(audio, trackId).catch(() => fail("Couldn't reach the media server."));
    }

    return () => {
      controller.abort();
      clearInterval(interval);
      unbind(audio);
      if (started) reportPlaybackEvent(trackId, "stop", audio.currentTime);
      sourceAttached.current = false;
      if (reuseDeck) {
        reuseDeck.onFatal = undefined;
        reuseDeck.dispose();
      } else {
        audio.pause();
        hls?.destroy();
        audio.removeAttribute("src");
        audio.load();
      }
    };
  }, [trackId, selection, crossfadeDeck]);

  return {
    audioRef,
    audioElementVersion,
    currentTrack,
    queue,
    queueIndex,
    upNext,
    queueSelection: selection,
    recentlyPlayed,
    isPlaying,
    shuffle,
    repeatMode,
    currentTime,
    duration,
    playbackError,
    volume,
    isMuted,
    studioEnabled,
    toggleStudio,
    studioRate,
    setStudioRate,
    preservePitch,
    setPreservePitch,
    studioGains,
    setStudioGains,
    studioBass,
    setStudioBass,
    studioWidth,
    setStudioWidth,
    studioToneStatus,
    studioLocalSource,
    studioLoop,
    changeStudioLoop,
    setStudioOutput,
    flowEnabled,
    flowSupported,
    toggleFlow,
    flowSeconds,
    setFlowSeconds,
    flowStrength,
    setFlowStrength,
    setVolume,
    toggleMute: () => setIsMuted((muted) => !muted),
    playQueue,
    playShuffledQueue,
    syncQueue,
    playTrack,
    isCurrentQueueTrack,
    playUpcoming: (offset: number) => selectIndex(queueIndex + 1 + offset),
    togglePlayPause,
    play,
    pausePlayback,
    skipNext,
    skipPrev,
    seekTo,
    toggleShuffle: () => {
      const seed = Math.floor(Math.random() * 2 ** 32);
      setState((previous) => toggleMusicShuffle(previous, seed));
    },
    cycleRepeat: () => setRepeatMode((mode) => mode === "off" ? "all" : mode === "all" ? "one" : "off"),
    reorderUpcoming: (entries: number[]) => {
      setState((previous) => previous.selection === selection && previous.order === order
        ? reorderUpcomingMusic(previous, entries)
        : previous);
    },
    removeFromQueue: (offset: number) => {
      setState((previous) => removeUpcomingMusic(previous, offset));
    },
  };
}
