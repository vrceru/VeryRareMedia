"use client";

import { useId } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import FlowCurve from "@/components/music/FlowCurve";
import type { FlowMode } from "@/lib/hooks/useMusicPlayback";

const sliderClass = "min-h-11 w-full cursor-pointer accent-[#D4AF37] disabled:cursor-default disabled:opacity-40";
const helpClass = "text-xs leading-relaxed text-white/65";
const modes: { value: FlowMode; label: string; description: string }[] = [
  { value: "off", label: "Off", description: "Uses standard track changes." },
  { value: "gapless", label: "Gapless", description: "Buffers the next track ahead of time so it can start when the current one ends." },
  { value: "crossfade", label: "Crossfade", description: "Starts the next track early and blends the two tracks together." },
];

export default function PlaybackTools() {
  const player = useMusicPlayer();
  const helpId = useId();
  const crossfade = player.flowMode === "crossfade";
  const unavailable = !player.flowSupported;

  return (
    <section className="space-y-3 text-white">
      <h2 className="text-2xl font-semibold tracking-tight">Flow</h2>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Transition style</legend>
        {modes.map(({ value, label, description }) => (
          <label key={value} className="flex min-h-11 items-center gap-3 rounded-xl border border-white/10 px-3 py-2 has-[:checked]:border-[#D4AF37]/45 has-[:checked]:bg-[#D4AF37]/10 has-[:disabled]:opacity-60">
            <input type="radio" name={`${helpId}-mode`} value={value} checked={player.flowMode === value}
              onChange={() => player.selectFlowMode(value)} disabled={value === "crossfade" && unavailable}
              aria-describedby={`${helpId}-${value}`} className="size-4 shrink-0 accent-[#D4AF37]" />
            <span>
              <span className="block text-sm font-medium">{label}</span>
              <span id={`${helpId}-${value}`} className={helpClass}>
                {value === "crossfade" && unavailable ? "Crossfade volume control is unavailable in this browser." : description}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      {player.flowMode !== "off" && player.upNext.length === 0 && player.repeatMode !== "all" && (
        <p className={helpClass}>Play an album or playlist to try a transition between tracks.</p>
      )}
      {crossfade && <FlowCurve seconds={player.flowSeconds} strength={player.flowStrength} />}
      {crossfade && <fieldset className="space-y-3 divide-y divide-white/10 pt-1">
        <legend className="sr-only">Flow settings</legend>
        <div>
          <label className="block text-sm">
            <span className="flex justify-between gap-3">Overlap <span aria-hidden="true" className="text-[#F3C969]">{player.flowSeconds}s</span></span>
            <input className={sliderClass} type="range" min={1} max={30} value={player.flowSeconds} aria-valuetext={`${player.flowSeconds} seconds`} aria-describedby={`${helpId}-overlap`} onChange={(event) => player.setFlowSeconds(event.currentTarget.valueAsNumber)} />
          </label>
          <p id={`${helpId}-overlap`} className={helpClass}>Sets how many seconds early the next track starts. Short tracks may use a shorter overlap.</p>
        </div>
        <div>
          <label className="block text-sm">
            <span className="flex justify-between gap-3">Fade strength <span aria-hidden="true" className="text-[#F3C969]">{player.flowStrength}%</span></span>
            <input className={sliderClass} type="range" min={0} max={100} step={5} value={player.flowStrength} aria-valuetext={`${player.flowStrength} percent`} aria-describedby={`${helpId}-strength`} onChange={(event) => player.setFlowStrength(event.currentTarget.valueAsNumber)} />
          </label>
          <p id={`${helpId}-strength`} className={helpClass}>Higher values bring the next track in sooner during the overlap. Lower values keep the current track louder for longer. At 0%, tracks play in sequence.</p>
        </div>
      </fieldset>}
    </section>
  );
}
