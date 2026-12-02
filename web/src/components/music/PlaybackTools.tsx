"use client";

import { useId } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import FlowCurve from "@/components/music/FlowCurve";

const sliderClass = "min-h-11 w-full cursor-pointer accent-[#D4AF37] disabled:cursor-default disabled:opacity-40";
const helpClass = "text-xs leading-relaxed text-white/65";

export default function PlaybackTools() {
  const player = useMusicPlayer();
  const helpId = useId();
  const enabled = player.flowEnabled;
  const unavailable = !player.flowSupported;

  return (
    <section className="space-y-3 text-white">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">Flow</h2>
        <button type="button" aria-pressed={enabled} aria-label="Enable Flow" aria-describedby={`${helpId}-toggle`}
          onClick={player.toggleFlow} disabled={unavailable}
          className={`min-h-11 min-w-14 rounded-full border px-3 text-xs font-semibold disabled:opacity-50 ${enabled ? "border-[#D4AF37]/45 bg-[#D4AF37]/15 text-[#F3C969]" : "border-white/15 bg-white/5 text-white/75"}`}>
          {enabled ? "On" : "Off"}
        </button>
      </div>
      <p id={`${helpId}-toggle`} className={helpClass}>
        {unavailable ? "This browser doesn’t support crossfade volume control."
          : "Turn automatic crossfade on or off. When on, the next song starts before the current one ends."}
      </p>
      <FlowCurve seconds={player.flowSeconds} strength={enabled ? player.flowStrength : 0} />
      {enabled && player.upNext.length === 0 && player.repeatMode !== "all" && (
        <p className={helpClass}>Play an album or playlist to try a transition between tracks.</p>
      )}
      <fieldset disabled={!enabled || unavailable} className="space-y-3 divide-y divide-white/10 pt-1">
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
      </fieldset>
    </section>
  );
}
