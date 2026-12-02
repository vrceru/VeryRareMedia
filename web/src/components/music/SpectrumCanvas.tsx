"use client";

import { useEffect, useRef } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { usePlaybackSpectrum } from "@/lib/hooks/usePlaybackSpectrum";
import { spectrumPalettes, spectrumSceneFor, type SpectrumSettings } from "@/lib/audio/spectrum";
import { renderSpectrum } from "@/lib/audio/renderSpectrum";

export default function SpectrumCanvas({ settings, subdued = false, onSignal }: {
  settings: SpectrumSettings; subdued?: boolean; onSignal?: (status: string) => void;
}) {
  const { audioRef, audioElementVersion, queueSelection, isPlaying, currentTrack } = useMusicPlayer();
  const { analyser, status, start, stop } = usePlaybackSpectrum(audioRef, queueSelection, audioElementVersion);
  const canvas = useRef<HTMLCanvasElement>(null);
  const phase = useRef(0);
  const scene = spectrumSceneFor(settings, currentTrack?.id ?? "");
  const palette = settings.palette === "scene" ? scene.colors : spectrumPalettes[settings.palette];

  useEffect(() => { onSignal?.(status); }, [onSignal, status]);

  useEffect(() => {
    let current = true;
    queueMicrotask(() => {
      if (!current) return;
      if (settings.enabled) void start();
      else stop();
    });
    return () => { current = false; };
  }, [settings.enabled, start, stop]);

  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!node || !ctx) return;
    const paint = ctx;
    const bins = new Uint8Array(analyser?.frequencyBinCount ?? 0);
    const samples = new Uint8Array(analyser?.fftSize ?? 0);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const quality = settings.quality === "low" ? 0.58 : settings.quality === "high" ? 1.35 : 1;
    const pixelRatio = Math.min(devicePixelRatio || 1, quality < 1 ? 1 : quality > 1 ? 1.8 : 1.25);
    let energy = 0;
    let prior = 0;
    let onset = 0;
    let frame = 0;
    let last = -Infinity;
    let w = 1;
    let h = 1;
    const live = settings.enabled && status === "live" && isPlaying;

    function draw(time: number) {
      if (document.hidden) return;
      const reduced = settings.reducedMotion || motion.matches || subdued;
      const animate = settings.enabled && isPlaying && (live || !reduced);
      const cadence = reduced ? 100 : quality < 1 ? 65 : quality > 1 ? 25 : 33;
      if (time - last < cadence) {
        if (animate) frame = requestAnimationFrame(draw);
        return;
      }
      if (!reduced && Number.isFinite(last)) phase.current += Math.min(100, time - last) * settings.speed / 100_000;
      last = time;
      if (analyser && live) {
        analyser.getByteFrequencyData(bins);
        analyser.getByteTimeDomainData(samples);
        let low = 0;
        for (let i = 1; i <= 12; i++) low += bins[i] ?? 0;
        const amplitude = Math.min(1, low / (255 * 12) * settings.sensitivity / 100);
        const response = 0.08 + (1 - settings.smoothing / 100) * 0.62;
        energy += (amplitude - energy) * response;
        onset = Math.max(onset * 0.78, Math.max(0, amplitude - prior) * 5);
        prior = amplitude;
      }
      const motionScale = subdued ? 0.28 : reduced ? 0.15 : 1;
      const mood = settings.environment === "artwork" ? 0.42 : 1;
      renderSpectrum(paint, {
        scene: scene.id, palette, width: w, height: h,
        time: reduced ? 0 : phase.current,
        energy: energy * settings.intensity / 100 * motionScale,
        beat: onset * settings.beat / 100 * motionScale,
        frequencies: bins, samples,
        brightness: (settings.brightness / 100) * (settings.intensity / 100) * (settings.environment === "dark" ? 0.54 : 1),
        atmosphere: mood, quality,
      });
      if (animate) frame = requestAnimationFrame(draw);
    }

    const resize = () => {
      const { width, height } = node.getBoundingClientRect();
      w = Math.max(1, width);
      h = Math.max(1, height);
      node.width = Math.round(w * pixelRatio);
      node.height = Math.round(h * pixelRatio);
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      restart();
    };
    function restart() {
      cancelAnimationFrame(frame);
      last = -Infinity;
      draw(performance.now());
    }
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    motion.addEventListener("change", restart);
    document.addEventListener("visibilitychange", restart);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      motion.removeEventListener("change", restart);
      document.removeEventListener("visibilitychange", restart);
    };
  }, [analyser, isPlaying, palette, scene.id, settings, status, subdued]);

  return (
    <canvas ref={canvas} aria-hidden="true" onPointerDown={() => { if (settings.enabled) void start(); }}
      className={`absolute inset-0 size-full ${settings.enabled ? "" : "opacity-0"}`} data-spectrum-signal={status} />
  );
}
