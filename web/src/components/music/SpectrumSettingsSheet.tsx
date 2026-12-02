"use client";

import { useEffect, useRef, useState } from "react";
import { spectrumScenes, type SpectrumSettings } from "@/lib/audio/spectrum";
import { renderSpectrum } from "@/lib/audio/renderSpectrum";
import type { SpectrumRoom } from "@/components/music/MusicPlayerContext";

type Props = {
  settings: SpectrumSettings;
  onChange: (patch: Partial<SpectrumSettings>) => void;
  onClose: () => void;
  onSave: () => void;
  onRestore: () => void;
  onLoad: () => void;
  hasPreset: boolean;
  room: SpectrumRoom | null;
  followRoom: boolean;
  onFollowRoom: (follow: boolean) => void;
  onShare: (share: boolean) => Promise<boolean>;
  signal: string;
};

const basics = [
  ["intensity", "Effect strength", 100, "Controls how pronounced the visuals are."],
  ["sensitivity", "Audio sensitivity", 200, "Higher values make quieter sounds register more strongly."],
  ["brightness", "Brightness", 100, "Sets the light level of the scene."],
] as const;
const advanced = [
  ["speed", "Animation speed", 200, "Changes how quickly the scene moves."],
  ["beat", "Beat response", 100, "Controls how much sharp changes in the music stand out."],
  ["smoothing", "Reaction smoothing", 100, "Higher values soften quick jumps between reactions."],
] as const;

function ScenePreview({ scene }: { scene: (typeof spectrumScenes)[number] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const designWave = Uint8Array.from({ length: 180 }, (_, index) => 128 + Math.sin(index * 0.17) * 42);
    const designBars = Uint8Array.from({ length: 360 }, (_, index) => 95 + Math.sin(Math.log(index + 1) * 5) * 65);
    renderSpectrum(ctx, {
      scene: scene.id, palette: scene.colors, width: 144, height: 84, time: 2.6, energy: 0.55, beat: 0.15,
      samples: designWave, frequencies: designBars, atmosphere: 1, brightness: 0.95, quality: 0.65,
    });
  }, [scene]);
  return <canvas ref={canvas} aria-hidden="true" width={144} height={84} className="mb-1 block w-full rounded-md" />;
}

export default function SpectrumSettingsSheet({ settings, onChange, onClose, onSave, onRestore, onLoad, hasPreset, room, followRoom, onFollowRoom, onShare, signal }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [notice, setNotice] = useState("");
  const [sharing, setSharing] = useState(false);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  function toggle(key: "enabled" | "automatic" | "withLyrics" | "reducedMotion", label: string, help: string) {
    return (
      <label className="flex min-h-12 items-center justify-between gap-4 text-sm">
        <span>{label}<span className="block text-xs text-white/65">{help}</span></span>
        <input type="checkbox" checked={settings[key]} onChange={(e) => onChange({ [key]: e.currentTarget.checked })} className="size-5 shrink-0 accent-[#EBC68A]" />
      </label>
    );
  }

  function sliders(items: typeof basics | typeof advanced) {
    return items.map(([key, label, max, help]) => (
      <label key={key} className="block py-1 text-sm">
        <span className="flex justify-between gap-3">{label}<span aria-hidden="true" className="text-[#EBC68A]">{settings[key]}%</span></span>
        <input type="range" min={0} max={max} step={5} value={settings[key]} aria-valuetext={`${settings[key]} percent`}
          onChange={(e) => onChange({ [key]: e.currentTarget.valueAsNumber })} className="min-h-9 w-full accent-[#EBC68A]" />
        <span className="block text-xs text-white/65">{help}</span>
      </label>
    ));
  }

  const selectClass = "min-h-11 w-full rounded-xl border border-white/20 bg-neutral-900 px-3 text-sm scheme-dark";
  return (
    <dialog ref={dialogRef} aria-labelledby="spectrum-settings-title"
      onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose(); }}
      onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="fixed inset-auto right-0 bottom-0 left-0 m-0 max-h-[84dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl border border-white/20 bg-[#13111d]/90 text-white shadow-2xl backdrop:bg-black/30 backdrop-blur-2xl sm:inset-0 sm:m-auto sm:max-h-[85dvh] sm:max-w-[490px] sm:rounded-3xl">
      <div className="space-y-4 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <header className="sticky top-0 z-10 -mx-5 -mt-4 flex items-center justify-between gap-3 border-b border-white/10 bg-[#15121e]/95 px-5 py-3 backdrop-blur-xl">
          <h2 id="spectrum-settings-title" className="text-lg font-semibold">Spectrum settings</h2>
          <button type="button" onClick={onClose} className="min-h-11 px-2 text-sm font-semibold text-[#EBC68A]">Done</button>
        </header>
        {toggle("enabled", "Spectrum", "Turns the visuals on or off. Music keeps playing.")}
        {settings.enabled && (signal === "unsupported" || signal === "unavailable") && (
          <p role="status" className="text-xs text-white/70">Playing the ambient version. Live audio reactions are unavailable for this browser or stream.</p>
        )}
        {room && (
          <section className="space-y-2 border-y border-white/12 pb-2">
            {room.settings && !room.isHost && (
              <label className="flex min-h-12 items-center justify-between gap-4 text-sm">
                <span>Follow room scene<span className="block text-xs text-white/65">Uses the host’s scene. Your motion and quality settings still apply.</span></span>
                <input type="checkbox" checked={followRoom} onChange={(event) => onFollowRoom(event.currentTarget.checked)} className="size-5 accent-[#EBC68A]" />
              </label>
            )}
            {room.isHost && (
              <div className="flex flex-wrap gap-x-4 text-sm text-[#EBC68A]">
                {[true, ...(room.settings ? [false] : [])].map((share) => (
                  <button key={String(share)} type="button" disabled={sharing} className="min-h-11" onClick={async () => {
                    setSharing(true);
                    const success = await onShare(share);
                    setNotice(success ? share ? "Scene shared with the room." : "Room scene cleared." : "Couldn’t update the room scene.");
                    if (success && share) onFollowRoom(true);
                    setSharing(false);
                  }}>{share ? "Share my scene" : "Stop sharing"}</button>
                ))}
              </div>
            )}
          </section>
        )}
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Scene</legend>
          <div className="grid grid-cols-3 gap-2">
            {spectrumScenes.map((scene) => (
              <button key={scene.id} type="button" aria-pressed={!settings.automatic && settings.scene === scene.id}
                onClick={() => { onFollowRoom(false); onChange({ scene: scene.id, automatic: false }); }} className="min-w-0 rounded-xl border border-white/10 p-1.5 text-center text-[11px] aria-pressed:border-[#EBC68A]">
                <ScenePreview scene={scene} />
                {scene.name}
              </button>
            ))}
          </div>
        </fieldset>
        {toggle("automatic", "Choose automatically", "Picks a scene for each track.")}
        {toggle("withLyrics", "Show behind Lyrics", "Uses a quieter version of the scene behind the words.")}
        <label className="block space-y-1 text-sm">Color palette
          <select value={settings.palette} onChange={(e) => onChange({ palette: e.currentTarget.value as SpectrumSettings["palette"] })} className={selectClass}>
            <option value="scene">Scene colors</option><option value="gold">Amber</option><option value="violet">Violet</option><option value="arctic">Arctic</option>
          </select>
          <span className="block text-xs text-white/65">Changes the colors across every scene.</span>
        </label>
        {sliders(basics)}
        <details className="space-y-3 border-y border-white/12 py-2">
          <summary className="cursor-pointer py-2 text-sm font-semibold">Advanced settings</summary>
          {sliders(advanced)}
          <label className="block space-y-1 text-sm">Environment
            <select value={settings.environment} onChange={(e) => onChange({ environment: e.currentTarget.value as SpectrumSettings["environment"] })} className={selectClass}>
              <option value="color">Scene glow</option><option value="artwork">Cover art</option><option value="dark">Dark stage</option>
            </select>
            <span className="block text-xs text-white/65">Chooses what sits behind the visual effects.</span>
          </label>
          <label className="block space-y-1 text-sm">Rendering quality
            <select value={settings.quality} onChange={(e) => onChange({ quality: e.currentTarget.value as SpectrumSettings["quality"] })} className={selectClass}>
              <option value="low">Battery saver</option><option value="balanced">Balanced</option><option value="high">High detail</option>
            </select>
            <span className="block text-xs text-white/65">Lower quality uses fewer resources.</span>
          </label>
          {toggle("reducedMotion", "Reduce motion", "Keeps the scene steadier and slows its reactions.")}
        </details>
        <div className="flex flex-wrap gap-x-5 text-sm font-medium text-[#EBC68A]">
          <button type="button" onClick={() => { onSave(); setNotice("Custom preset saved."); }} className="min-h-11">Save custom preset</button>
          {hasPreset && <button type="button" onClick={() => { onLoad(); setNotice("Custom preset loaded."); }} className="min-h-11">Load saved preset</button>}
          <button type="button" onClick={() => { onRestore(); setNotice("Defaults restored."); }} className="min-h-11">Restore defaults</button>
        </div>
        <p role="status" className="text-xs text-white/70">{notice}</p>
      </div>
    </dialog>
  );
}
