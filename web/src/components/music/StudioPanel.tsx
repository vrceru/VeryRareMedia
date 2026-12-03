"use client";

import { useId, type CSSProperties } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { FLAT_STUDIO_EQ, STUDIO_EQ_PRESETS, STUDIO_FREQUENCIES } from "@/lib/audio/studio";
import StudioTrackCreator from "@/components/music/StudioTrackCreator";
import styles from "./StudioPanel.module.css";

const tempoPresets = [
  { id: "original", label: "Original", rate: 1, pitch: true },
  { id: "slowed", label: "Slowed", rate: 0.85, pitch: false },
  { id: "sped-up", label: "Sped Up", rate: 1.25, pitch: false },
  { id: "clear-tempo", label: "Faster, Original Pitch", rate: 1.15, pitch: true },
] as const;
const bandDescriptions = [
  "Deep sub-bass", "Kick and low bass", "Bass warmth", "Lower-mid body", "Midrange fullness",
  "Vocal presence", "Attack and clarity", "Vocal and drum detail", "Treble and cymbals", "High-end air",
] as const;
const selectClass = "min-h-11 w-full rounded-full border border-white/20 bg-neutral-900 px-3 text-center text-sm text-white scheme-dark";
const helpClass = "text-[11px] leading-relaxed text-white/65";

function labelFrequency(hz: number) {
  return hz >= 1000 ? `${hz / 1000} kHz` : `${hz} Hz`;
}

function StudioSlider({ label, description, value, valueLabel, onChange, min = 0, max = 100, step = 1 }: {
  label: string; description: string; value: number; valueLabel: string;
  onChange: (value: number) => void; min?: number; max?: number; step?: number;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label className="block">
        <span className="flex flex-wrap justify-center gap-x-2 gap-y-0.5 text-xs font-medium text-white/85">
          <span>{label}</span><span aria-hidden className="shrink-0 tabular-nums text-white">{valueLabel}</span>
        </span>
        <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={valueLabel}
          aria-describedby={id} onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
          className={`${styles.slider} rounded focus-visible:outline-2 focus-visible:outline-[#E8C57E]`}
          style={{ "--studio-progress": `${(value - min) * 100 / (max - min)}%` } as CSSProperties} />
      </label>
      <p id={id} className={helpClass}>{description}</p>
    </div>
  );
}

function EqualizerCurve({ gains }: { gains: readonly number[] }) {
  const coordinates = STUDIO_FREQUENCIES.map((_, i) => ({
    x: 28 + i * 31,
    y: 64 - (gains[i] ?? 0) * 4,
  }));
  return (
    <svg viewBox="0 0 320 122" aria-hidden="true" className="w-full rounded-xl bg-black/20">
      {[16, 40, 64, 88, 112].map((y) => <path key={y} d={`M28 ${y}h279`} stroke="white" strokeOpacity={y === 64 ? 0.24 : 0.12} strokeDasharray="3 4" />)}
      <g fill="#b4ada3" fontSize="8">
        <text x="4" y="19">+12</text><text x="14" y="67">0</text><text x="5" y="115">−12</text>
      </g>
      <polyline points={coordinates.map(({ x, y }) => `${x},${y}`).join(" ")} fill="none" stroke="#C8A569" strokeWidth="2.5" strokeLinejoin="round" />
      {coordinates.map(({ x, y }) => <circle key={x} cx={x} cy={y} r="3.2" fill="#E4BF7D" />)}
    </svg>
  );
}

export default function StudioPanel() {
  const player = useMusicPlayer();
  const id = useId();
  const eqPreset = STUDIO_EQ_PRESETS.find((preset) => preset.gains.every((gain, index) => gain === player.studioGains[index]))?.id ?? "custom";
  const tempoPreset = tempoPresets.find((preset) => preset.rate === player.studioRate && preset.pitch === player.preservePitch)?.id ?? "custom";
  const toneEnabled = player.studioEnabled && player.studioToneStatus === "ready" && player.studioLocalSource;

  function reset() {
    player.setStudioGains(FLAT_STUDIO_EQ);
    player.setStudioBass(0);
    player.setStudioWidth(0);
    player.setStudioRate(1);
    player.setPreservePitch(true);
    player.changeStudioLoop(null);
  }

  return (
    <section className="mx-auto w-full max-w-md space-y-4 text-center text-white">
      <header className="flex flex-col items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight uppercase">Studio</h2>
          <p className="mt-1 text-xs text-white/70">Equalizer and playback</p>
        </div>
        <button type="button" onClick={() => void player.toggleStudio()} aria-label="Enable Studio" aria-pressed={player.studioEnabled}
          aria-describedby={`${id}-power`} className="min-h-11 shrink-0 rounded-full border border-white/20 px-4 text-sm font-semibold aria-pressed:bg-white aria-pressed:text-black">
          {player.studioEnabled ? "Enabled" : "Off"}
        </button>
      </header>
      <p id={`${id}-power`} className={helpClass}>Applies your sound and speed settings. Turn Studio off to hear the original playback.</p>
      {player.studioEnabled && player.studioToneStatus === "unavailable" && (
        <p role="status" className="text-xs text-amber-200">Sound effects are unavailable on this output. Speed and pitch controls are still available.</p>
      )}
      {player.studioEnabled && player.studioToneStatus === "ready" && !player.studioLocalSource && (
        <p role="status" className="text-xs text-amber-200">EQ and enhancements apply to local library streams. Speed and pitch controls are still available.</p>
      )}

      <fieldset disabled={!toneEnabled} className="space-y-3">
        <legend className="sr-only">Equalizer</legend>
        <label className="block space-y-1.5 text-sm">
          <span>EQ preset</span>
          <select className={selectClass} value={eqPreset} aria-describedby={`${id}-eq`} onChange={(event) => {
            const preset = STUDIO_EQ_PRESETS.find((option) => option.id === event.target.value);
            if (preset) player.setStudioGains(preset.gains);
          }}>
            <option value="custom" disabled>Custom</option>
            {STUDIO_EQ_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
          </select>
        </label>
        <p id={`${id}-eq`} className={helpClass}>Loads a ten-band curve for local playback. Adjust any band to customize it.</p>
        <EqualizerCurve gains={player.studioGains} />
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          {STUDIO_FREQUENCIES.map((frequency, index) => {
            const db = player.studioGains[index] ?? 0;
            return <StudioSlider key={frequency} label={labelFrequency(frequency)} description={bandDescriptions[index]} value={db}
              valueLabel={`${db > 0 ? "+" : ""}${db} dB`} min={-12} max={12} onChange={(value) =>
                player.setStudioGains((previous) => previous.map((gain, band) => band === index ? value : gain))} />;
          })}
        </div>
        <div className="space-y-4 border-t border-white/15 pt-4">
          <StudioSlider label="Bass enhancement" description="Adds weight below 125 Hz across all EQ presets." value={player.studioBass} valueLabel={`${player.studioBass}%`} onChange={player.setStudioBass} step={5} />
          <StudioSlider label="Spatial enhancement" description="Widens the stereo image. Mono recordings stay centered." value={player.studioWidth} valueLabel={`${player.studioWidth}%`} onChange={player.setStudioWidth} step={5} />
        </div>
      </fieldset>

      <fieldset disabled={!player.studioEnabled} className="space-y-3 border-t border-white/15 pt-4">
        <legend className="sr-only">Speed and pitch</legend>
        <label className="block space-y-1.5 text-sm">
          <span>Speed preset</span>
          <select className={selectClass} value={tempoPreset} aria-describedby={`${id}-tempo`} onChange={(event) => {
            const preset = tempoPresets.find((option) => option.id === event.target.value);
            if (!preset) return;
            player.setStudioRate(preset.rate);
            player.setPreservePitch(preset.pitch);
          }}>
            <option value="custom" disabled>Custom</option>
            {tempoPresets.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
          </select>
        </label>
        <p id={`${id}-tempo`} className={helpClass}>Sets speed and pitch together. Your EQ settings stay in place.</p>
        <StudioSlider label="Playback speed" description="Slows down or speeds up playback. 1× is the original speed." value={player.studioRate} valueLabel={`${player.studioRate.toFixed(2)}×`} min={0.75} max={1.5} step={0.05} onChange={player.setStudioRate} />
        <label className="flex min-h-10 items-center justify-center gap-3 text-sm">
          Preserve pitch
          <input type="checkbox" checked={player.preservePitch} onChange={(event) => player.setPreservePitch(event.target.checked)} aria-describedby={`${id}-pitch`} className="size-5 accent-[#D4AF37]" />
        </label>
        <p id={`${id}-pitch`} className={helpClass}>Keeps vocals and instruments at their original pitch when you change speed.</p>
      </fieldset>
      <button type="button" onClick={reset} aria-describedby={`${id}-reset`} className="min-h-11 w-full rounded-full border border-white/25 text-sm font-semibold">Reset to original sound</button>
      <p id={`${id}-reset`} className={helpClass}>Clears EQ, bass, stereo widening, and the active loop. Returns speed to 1× and turns Preserve pitch back on.</p>
      {player.currentTrack && <StudioTrackCreator key={player.currentTrack.id} trackId={player.currentTrack.id} />}
    </section>
  );
}
