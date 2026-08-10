"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type Hls from "hls.js";
import { reportPlaybackEvent, type PlaybackSource } from "@/lib/playback";

export type RepeatMode = "off" | "all" | "one";
export type NowPlayingPanel = "upNext" | "lyrics" | null;

// The player's own currency — deliberately independent of both the mock
// lib/music.ts model and the real RealTrack API shape. RealTrack already
// satisfies this structurally; mock tracks are adapted at the call site.
export interface PlayerTrack {
  id: string;
  title: string;
  artistName?: string;
  albumId?: string;
  albumTitle?: string;
  duration?: string;
  isFavorite?: boolean;
}

export type CastState = "disconnected" | "connecting" | "connected";

interface MusicPlayerContextValue {
  audioRef: RefObject<HTMLAudioElement | null>;
  currentTrack: PlayerTrack | null;
  queue: PlayerTrack[];
  queueIndex: number;
  upNext: PlayerTrack[];
  recentlyPlayed: PlayerTrack[];
  isPlaying: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  isExpanded: boolean;
  isQueueOpen: boolean;
  isCompactBar: boolean;
  volume: number;
  isMuted: boolean;
  nowPlayingPanel: NowPlayingPanel;
  currentTime: number;
  duration: number;
  playbackError: string | null;
  setNowPlayingPanel: (panel: NowPlayingPanel) => void;
  playTrack: (track: PlayerTrack, queue?: PlayerTrack[]) => void;
  playQueue: (tracks: PlayerTrack[], startIndex?: number) => void;
  togglePlayPause: () => void;
  skipNext: () => void;
  skipPrev: () => void;
  seekTo: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  expandPlayer: () => void;
  collapsePlayer: () => void;
  openQueue: () => void;
  closeQueue: () => void;
  toggleQueue: () => void;
  setCompactBar: (value: boolean) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  moveQueueItem: (trackId: string, direction: "up" | "down") => void;
  removeFromQueue: (trackId: string) => void;
  pausePlayback: () => void;
  castSupported: boolean;
  castAvailable: boolean;
  castState: CastState;
  promptCast: () => void;
  outputDeviceSupported: boolean;
  activeOutputDeviceId: string | null;
  listOutputDevices: () => Promise<MediaDeviceInfo[]>;
  selectOutputDevice: (deviceId: string) => Promise<void>;
  play: () => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [queue, setQueue] = useState<PlayerTrack[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [recentlyPlayed, setRecentlyPlayed] = useState<PlayerTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isCompactBar, setIsCompactBar] = useState(false);
  const [volume, setVolumeState] = useState(70);
  const [isMuted, setIsMuted] = useState(false);
  const [nowPlayingPanel, setNowPlayingPanel] = useState<NowPlayingPanel>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [castAvailable, setCastAvailable] = useState(false);
  const [castState, setCastState] = useState<CastState>("disconnected");
  const [activeOutputDeviceId, setActiveOutputDeviceId] = useState<string | null>(null);

  // Both are real, browser-native capabilities (Remote Playback API for
  // Chromecast/AirPlay, Audio Output Devices API for routing to a specific
  // output like a paired Bluetooth speaker) — never simulated. Neither is
  // universally supported, so the UI must only offer what's actually there.
  const castSupported =
    typeof HTMLMediaElement !== "undefined" && "remote" in HTMLMediaElement.prototype;
  const outputDeviceSupported =
    typeof HTMLMediaElement !== "undefined" &&
    "setSinkId" in HTMLMediaElement.prototype &&
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.enumerateDevices;

  const currentTrack = queue[queueIndex] ?? null;
  const upNext = queue.slice(queueIndex + 1);

  // Resets the displayed progress the instant the track identity changes,
  // without waiting a render for an effect — the React-recommended way to
  // adjust state in response to a prop/derived-value change rather than
  // synchronizing it after the fact in an effect.
  const currentTrackId = currentTrack?.id ?? null;
  const [resetForTrackId, setResetForTrackId] = useState<string | null>(null);
  if (currentTrackId !== resetForTrackId) {
    setResetForTrackId(currentTrackId);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackError(null);
  }

  // Read by the ended-track handler below, which is registered once and would
  // otherwise close over the queue/repeatMode from its first render.
  const latestRef = useRef({ queue, queueIndex, repeatMode });
  useEffect(() => {
    latestRef.current = { queue, queueIndex, repeatMode };
  });

  function noteRecentlyPlayed(track: PlayerTrack) {
    setRecentlyPlayed((prev) => [track, ...prev.filter((t) => t.id !== track.id)].slice(0, 20));
  }

  function playQueue(tracks: PlayerTrack[], startIndex = 0) {
    if (tracks.length === 0) return;
    setQueue(tracks);
    setQueueIndex(startIndex);
    setIsPlaying(true);
    noteRecentlyPlayed(tracks[startIndex]);
  }

  function playTrack(track: PlayerTrack, trackQueue?: PlayerTrack[]) {
    const list = trackQueue ?? [track];
    const index = list.findIndex((t) => t.id === track.id);
    playQueue(list, index >= 0 ? index : 0);
  }

  function togglePlayPause() {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }

  // Unlike togglePlayPause, forces playback regardless of current state —
  // needed by remote sync (useListenParty), which must apply an authoritative
  // "playing" state rather than flip whatever the local state happens to be.
  function play() {
    audioRef.current?.play().catch(() => {});
  }

  function skipNext() {
    if (queue.length === 0) return;

    setQueueIndex((index) => {
      const next = index + 1;
      if (next < queue.length) {
        noteRecentlyPlayed(queue[next]);
        return next;
      }
      if (repeatMode === "all") {
        noteRecentlyPlayed(queue[0]);
        return 0;
      }
      setIsPlaying(false);
      return index;
    });
  }

  function skipPrev() {
    if (queue.length === 0) return;
    setQueueIndex((index) => Math.max(0, index - 1));
  }

  function seekTo(seconds: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration || seconds));
    setCurrentTime(audio.currentTime);
  }

  function toggleShuffle() {
    setShuffle((current) => !current);
  }

  function cycleRepeat() {
    setRepeatMode((mode) => (mode === "off" ? "all" : mode === "all" ? "one" : "off"));
  }

  function setVolume(value: number) {
    setVolumeState(Math.max(0, Math.min(100, value)));
    if (value > 0) {
      setIsMuted(false);
    }
  }

  function moveQueueItem(trackId: string, direction: "up" | "down") {
    setQueue((current) => {
      const index = current.findIndex((track) => track.id === trackId);
      if (index <= queueIndex) return current;

      const swapWith = direction === "up" ? index - 1 : index + 1;
      if (swapWith <= queueIndex || swapWith >= current.length) return current;

      const next = [...current];
      [next[index], next[swapWith]] = [next[swapWith], next[index]];
      return next;
    });
  }

  function removeFromQueue(trackId: string) {
    setQueue((current) => {
      const index = current.findIndex((track) => track.id === trackId);
      if (index <= queueIndex) return current;
      return current.filter((_, i) => i !== index);
    });
  }

  // Negotiates and attaches a playable source whenever the current track
  // changes. Kept separate from the play/pause sync below so switching tracks
  // and toggling playback on the same track never fight over the element.
  useEffect(() => {
    const audio = audioRef.current;
    if (!currentTrack || !audio) return;

    let cancelled = false;
    const trackId = currentTrack.id;

    async function attach() {
      const response = await fetch(`/api/jellyfin/playback/${trackId}`);

      if (!response.ok) {
        if (!cancelled) {
          setPlaybackError(
            response.status === 404
              ? "This track has no playable audio file on the server."
              : "The media server couldn't start this track."
          );
          setIsPlaying(false);
        }
        return;
      }

      const source = (await response.json()) as PlaybackSource;
      if (cancelled || !audio) return;

      hlsRef.current?.destroy();
      hlsRef.current = null;

      const nativeHls = audio.canPlayType("application/vnd.apple.mpegurl") !== "";

      if (source.isHls && !nativeHls) {
        const { default: HlsClass } = await import("hls.js");
        if (cancelled) return;

        if (!HlsClass.isSupported()) {
          setPlaybackError("This browser can't play the format the server offered.");
          return;
        }

        const hls = new HlsClass({ enableWorker: true });
        hls.loadSource(source.url);
        hls.attachMedia(audio);
        hls.on(HlsClass.Events.ERROR, (_event, data) => {
          if (!data.fatal || cancelled) return;
          setPlaybackError("The stream stopped unexpectedly.");
        });
        hlsRef.current = hls;
      } else {
        audio.src = source.url;
      }

      if (!cancelled) {
        audio.play().catch(() => setIsPlaying(false));
      }
    }

    attach().catch(() => {
      if (!cancelled) {
        setPlaybackError("Couldn't reach the media server.");
        setIsPlaying(false);
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTrackId]);

  // Mirrors the audio element's real play/pause/time/duration/ended state back
  // into React — imperative calls (togglePlayPause, seekTo) drive the element,
  // this effect is the only writer of the corresponding state.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    function handlePlay() {
      setIsPlaying(true);
    }
    function handlePause() {
      setIsPlaying(false);
    }
    function handleTimeUpdate() {
      setCurrentTime(audio!.currentTime);
    }
    function handleDurationChange() {
      if (Number.isFinite(audio!.duration)) setDuration(audio!.duration);
    }
    function handleEnded() {
      const { queue: q, queueIndex: index, repeatMode: mode } = latestRef.current;

      if (mode === "one") {
        audio!.currentTime = 0;
        audio!.play().catch(() => {});
        return;
      }

      const next = index + 1;
      if (next < q.length) {
        setQueueIndex(next);
        noteRecentlyPlayed(q[next]);
      } else if (mode === "all" && q.length > 0) {
        setQueueIndex(0);
        noteRecentlyPlayed(q[0]);
      } else {
        setIsPlaying(false);
      }
    }
    function handleError() {
      setPlaybackError("Playback failed.");
      setIsPlaying(false);
    }

    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);
    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("durationchange", handleDurationChange);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    return () => {
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("durationchange", handleDurationChange);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = (isMuted ? 0 : volume) / 100;
  }, [volume, isMuted]);

  // Subscribes to the Remote Playback API's own availability/state callbacks
  // rather than polling — mirrors the addEventListener pattern used for the
  // audio element itself above.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !castSupported) return;

    let watchId: number | undefined;
    let cancelled = false;

    audio.remote
      .watchAvailability((available) => {
        if (!cancelled) setCastAvailable(available);
      })
      .then((id) => {
        if (cancelled) {
          audio.remote.cancelWatchAvailability(id).catch(() => {});
        } else {
          watchId = id;
        }
      })
      .catch(() => {
        // Some browsers reject this when no remote-playback route exists at
        // all — that's an honest "unavailable", not an error to surface.
      });

    function handleConnecting() {
      setCastState("connecting");
    }
    function handleConnect() {
      setCastState("connected");
    }
    function handleDisconnect() {
      setCastState("disconnected");
    }

    audio.remote.addEventListener("connecting", handleConnecting);
    audio.remote.addEventListener("connect", handleConnect);
    audio.remote.addEventListener("disconnect", handleDisconnect);

    return () => {
      cancelled = true;
      if (watchId !== undefined) audio.remote.cancelWatchAvailability(watchId).catch(() => {});
      audio.remote.removeEventListener("connecting", handleConnecting);
      audio.remote.removeEventListener("connect", handleConnect);
      audio.remote.removeEventListener("disconnect", handleDisconnect);
    };
  }, [castSupported]);

  function promptCast() {
    audioRef.current?.remote.prompt().catch(() => {});
  }

  async function listOutputDevices(): Promise<MediaDeviceInfo[]> {
    if (!outputDeviceSupported) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((device) => device.kind === "audiooutput");
  }

  async function selectOutputDevice(deviceId: string): Promise<void> {
    const audio = audioRef.current;
    if (!audio?.setSinkId) return;
    await audio.setSinkId(deviceId);
    setActiveOutputDeviceId(deviceId);
  }

  // Without these reports Jellyfin never records a resume position, so the
  // Continue Listening row stays permanently empty no matter how much is
  // actually played.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;

    const trackId = currentTrack.id;

    const onPlay = () => reportPlaybackEvent(trackId, "start", audio.currentTime);
    const onPause = () => reportPlaybackEvent(trackId, "progress", audio.currentTime, true);
    const interval = setInterval(() => {
      if (!audio.paused) reportPlaybackEvent(trackId, "progress", audio.currentTime);
    }, 10_000);

    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);

    return () => {
      clearInterval(interval);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      reportPlaybackEvent(trackId, "stop", audio.currentTime);
    };
  }, [currentTrack]);

  return (
    <MusicPlayerContext.Provider
      value={{
        audioRef,
        currentTrack,
        queue,
        queueIndex,
        upNext,
        recentlyPlayed,
        isPlaying,
        shuffle,
        repeatMode,
        isExpanded,
        isQueueOpen,
        isCompactBar,
        volume,
        isMuted,
        nowPlayingPanel,
        currentTime,
        duration,
        playbackError,
        setNowPlayingPanel,
        playTrack,
        playQueue,
        togglePlayPause,
        skipNext,
        skipPrev,
        seekTo,
        toggleShuffle,
        cycleRepeat,
        expandPlayer: () => setIsExpanded(true),
        collapsePlayer: () => setIsExpanded(false),
        openQueue: () => setIsQueueOpen(true),
        closeQueue: () => setIsQueueOpen(false),
        toggleQueue: () => setIsQueueOpen((open) => !open),
        setCompactBar: setIsCompactBar,
        setVolume,
        toggleMute: () => setIsMuted((muted) => !muted),
        moveQueueItem,
        removeFromQueue,
        pausePlayback: () => audioRef.current?.pause(),
        castSupported,
        castAvailable,
        castState,
        promptCast,
        outputDeviceSupported,
        activeOutputDeviceId,
        listOutputDevices,
        selectOutputDevice,
        play,
      }}
    >
      {children}
      <audio ref={audioRef} className="hidden" />
    </MusicPlayerContext.Provider>
  );
}

export function useMusicPlayer(): MusicPlayerContextValue {
  const context = useContext(MusicPlayerContext);

  if (!context) {
    throw new Error("useMusicPlayer must be used within a MusicPlayerProvider");
  }

  return context;
}
