"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

type CaptureElement = HTMLAudioElement & {
  captureStream?: () => MediaStream;
  mozCaptureStream?: () => MediaStream;
};

type Signal = { context: AudioContext; analyser: AnalyserNode };
type Status = "off" | "waiting" | "live" | "unsupported" | "unavailable";

export function usePlaybackSpectrum(audioRef: RefObject<HTMLAudioElement | null>, selection: number, version: number) {
  const [signal, setSignal] = useState<Signal | null>(null);
  const [status, setStatus] = useState<Status>("off");
  const currentSignal = useRef<Signal | null>(null);

  const start = useCallback(async () => {
    const audio = audioRef.current as CaptureElement | null;
    if (!audio || !(audio.captureStream || audio.mozCaptureStream) || typeof AudioContext === "undefined") {
      setStatus("unsupported");
      return;
    }
    if (currentSignal.current) {
      await currentSignal.current.context.resume().catch(() => {});
      return;
    }
    let context: AudioContext | undefined;
    try {
      // Sampling a captured stream leaves the player's original output path intact.
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.79;
      const nextSignal = { context, analyser };
      currentSignal.current = nextSignal;
      setSignal(nextSignal);
      setStatus("waiting");
      await context.resume();
    } catch {
      void context?.close().catch(() => {});
      if (currentSignal.current?.context === context || !currentSignal.current) {
        currentSignal.current = null;
        setStatus("unavailable");
        setSignal(null);
      }
    }
  }, [audioRef]);

  const stop = useCallback(() => {
    currentSignal.current = null;
    setSignal(null);
    setStatus("off");
  }, []);

  useEffect(() => {
    if (!signal) return;
    return () => {
      if (currentSignal.current === signal) currentSignal.current = null;
      void signal.context.close().catch(() => {});
    };
  }, [signal]);

  useEffect(() => {
    const audio = audioRef.current as CaptureElement | null;
    const capture = audio?.captureStream ?? audio?.mozCaptureStream;
    if (!signal || !audio || !capture) return;
    const captureAudio = capture.bind(audio);
    const controller = new AbortController();
    const { context, analyser } = signal;
    let stream: MediaStream | undefined;
    let source: MediaStreamAudioSourceNode | undefined;

    function connect() {
      source?.disconnect();
      source = undefined;
      const track = stream?.getAudioTracks().find((candidate) => candidate.readyState === "live");
      if (!track) {
        setStatus("waiting");
        return;
      }
      try {
        source = context.createMediaStreamSource(new MediaStream([track]));
        source.connect(analyser);
        setStatus("live");
      } catch {
        setStatus("unavailable");
      }
    }

    function attach() {
      if (stream || context.state === "closed") return;
      try {
        stream = captureAudio();
        stream.addEventListener("addtrack", connect, { signal: controller.signal });
        stream.addEventListener("removetrack", connect, { signal: controller.signal });
        connect();
      } catch {
        setStatus("unavailable");
      }
    }

    audio.addEventListener("loadeddata", attach, { signal: controller.signal });
    audio.addEventListener("playing", attach, { signal: controller.signal });
    // Run after the current track's source has been installed.
    queueMicrotask(() => {
      if (!controller.signal.aborted) attach();
    });

    return () => {
      controller.abort();
      source?.disconnect();
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [audioRef, selection, signal, version]);

  return { analyser: signal?.analyser, status, start, stop };
}
