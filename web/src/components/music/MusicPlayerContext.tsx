"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useMusicPlayback, type PlayerTrack, type RepeatMode } from "@/lib/hooks/useMusicPlayback";
import type { SharedSpectrum } from "@/lib/audio/spectrum";
import { useTrackFavorite } from "@/components/music/useTrackFavorite";

export type { PlayerTrack, RepeatMode } from "@/lib/hooks/useMusicPlayback";
export type NowPlayingPanel = "upNext" | "lyrics" | "studio" | "flow" | "spectrum" | null;

export type CastState = "disconnected" | "connecting" | "connected";
export type SpectrumRoom = { code: string; isHost: boolean; settings: SharedSpectrum | null };

type AudioControls = Pick<ReturnType<typeof useMusicPlayback>,
  | "studioEnabled" | "toggleStudio" | "studioRate" | "setStudioRate"
  | "preservePitch" | "setPreservePitch"
  | "studioGains" | "setStudioGains" | "studioBass" | "setStudioBass"
  | "studioWidth" | "setStudioWidth" | "studioToneStatus" | "studioLocalSource"
  | "flowEnabled" | "flowSupported" | "toggleFlow" | "flowSeconds" | "setFlowSeconds"
  | "flowStrength" | "setFlowStrength"
>;
type SessionTransport = Pick<ReturnType<typeof useMusicPlayback>, "play" | "pausePlayback" | "seekTo" | "syncQueue">;
type SessionAccess = { canControl: boolean; isHost: boolean };

interface MusicPlayerContextValue extends AudioControls {
  audioRef: RefObject<HTMLAudioElement | null>;
  audioElementVersion: number;
  spectrumRoom: SpectrumRoom | null;
  setSpectrumRoom: (room: SpectrumRoom | null) => void;
  currentTrack: PlayerTrack | null;
  currentTrackFavorite: ReturnType<typeof useTrackFavorite>;
  sessionTransport: SessionTransport;
  canControlSession: boolean;
  setSessionAccess: (access: SessionAccess | null) => void;
  queue: PlayerTrack[];
  queueIndex: number;
  upNext: { entry: number; track: PlayerTrack }[];
  queueSelection: number;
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
  playTrack: (track: PlayerTrack, queue?: PlayerTrack[], position?: number) => void;
  isCurrentQueueTrack: (track: PlayerTrack, queue: PlayerTrack[] | undefined, position: number) => boolean;
  playUpcoming: (offset: number) => void;
  syncQueue: (tracks: PlayerTrack[], startIndex?: number) => void;
  playQueue: (tracks: PlayerTrack[], startIndex?: number) => void;
  playShuffledQueue: (tracks: PlayerTrack[]) => void;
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
  reorderUpcoming: (entries: number[]) => void;
  removeFromQueue: (offset: number) => void;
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
  const [activeOutputDeviceId, setActiveOutputDeviceId] = useState<string | null>(null);
  const [sessionAccess, setSessionAccess] = useState<SessionAccess | null>(null);
  const canControlSession = sessionAccess?.canControl ?? true;
  const playback = useMusicPlayback(activeOutputDeviceId ?? undefined, sessionAccess?.isHost ?? true);
  const { audioRef, audioElementVersion } = playback;
  const currentTrackFavorite = useTrackFavorite(playback.currentTrack?.id ?? "", playback.currentTrack?.isFavorite);

  const [isExpanded, setIsExpanded] = useState(false);
  const [spectrumRoom, setSpectrumRoom] = useState<SpectrumRoom | null>(null);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isCompactBar, setIsCompactBar] = useState(false);
  const [nowPlayingPanel, setNowPlayingPanel] = useState<NowPlayingPanel>(null);
  const [castAvailable, setCastAvailable] = useState(false);
  const [castState, setCastState] = useState<CastState>("disconnected");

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
  }, [audioRef, audioElementVersion, castSupported]);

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
    await playback.setStudioOutput(deviceId);
    await audio.setSinkId(deviceId);
    setActiveOutputDeviceId(deviceId);
  }

  function allowControl<Args extends unknown[]>(action: (...args: Args) => void) {
    return (...args: Args) => {
      if (canControlSession) action(...args);
    };
  }

  return (
    <MusicPlayerContext.Provider
      value={{
        ...playback,
        sessionTransport: playback,
        canControlSession,
        setSessionAccess,
        play: allowControl(playback.play),
        pausePlayback: allowControl(playback.pausePlayback),
        togglePlayPause: allowControl(playback.togglePlayPause),
        seekTo: allowControl(playback.seekTo),
        skipNext: allowControl(playback.skipNext),
        skipPrev: allowControl(playback.skipPrev),
        playTrack: allowControl(playback.playTrack),
        playQueue: allowControl(playback.playQueue),
        playShuffledQueue: allowControl(playback.playShuffledQueue),
        playUpcoming: allowControl(playback.playUpcoming),
        reorderUpcoming: allowControl(playback.reorderUpcoming),
        removeFromQueue: allowControl(playback.removeFromQueue),
        toggleShuffle: allowControl(playback.toggleShuffle),
        cycleRepeat: allowControl(playback.cycleRepeat),
        currentTrackFavorite,
        spectrumRoom,
        setSpectrumRoom,
        isExpanded,
        isQueueOpen,
        isCompactBar,
        nowPlayingPanel,
        setNowPlayingPanel,
        expandPlayer: () => setIsExpanded(true),
        collapsePlayer: () => setIsExpanded(false),
        openQueue: () => setIsQueueOpen(true),
        closeQueue: () => setIsQueueOpen(false),
        toggleQueue: () => setIsQueueOpen((open) => !open),
        setCompactBar: setIsCompactBar,
        castSupported,
        castAvailable,
        castState,
        promptCast,
        outputDeviceSupported,
        activeOutputDeviceId,
        listOutputDevices,
        selectOutputDevice,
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
