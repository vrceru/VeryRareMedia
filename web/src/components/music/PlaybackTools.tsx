"use client";

import { useId } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import FlowCurve from "@/components/music/FlowCurve";

const sliderClass = "min-h-11 w-full cursor-pointer accent-[#D4AF37] disabled:cursor-default disabled:opacity-40";
const helpClass = "text-xs leading-relaxed text-white/65";

export default function PlaybackTools() {
  const player = useMusicPlayer();
  const helpId = useId();
  const crossfade = player.flowEnabled;
  const unavailable = !player.flowSupported;

  return (
    <section className="mx-auto w-full max-w-sm space-y-4 text-center text-white">
      <h2 className="text-2xl font-semibold tracking-tight">Flow</h2>
      <button type="button" aria-pressed={crossfade} aria-describedby={`${helpId}-crossfade`}
        onClick={() => void player.toggleFlow()} disabled={unavailable}
        className="min-h-11 rounded-full border border-white/20 px-5 text-sm font-semibold aria-pressed:border-[#D4AF37]/45 aria-pressed:bg-[#D4AF37]/15 aria-pressed:text-[#F3C969] disabled:opacity-50">
        Crossfade {crossfade ? "on" : "off"}
      </button>
      <p id={`${helpId}-crossfade`} className={helpClass}>
        {unavailable ? "Crossfade is unavailable on this browser or audio output."
          : "Starts the next track early and fades between the two tracks."}
      </p>
      {crossfade && player.upNext.length === 0 && player.repeatMode !== "all" && (
        <p className={helpClass}>Play an album or playlist to try a transition between tracks.</p>
      )}
      {crossfade && <FlowCurve seconds={player.flowSeconds} strength={player.flowStrength} />}
      {crossfade && <fieldset className="space-y-3 divide-y divide-white/10 pt-1">
        <legend className="sr-only">Flow settings</legend>
        <div>
          <label className="block text-sm">
            <span className="flex justify-center gap-2">Overlap <span aria-hidden="true" className="text-[#F3C969]">{player.flowSeconds}s</span></span>
            <input className={sliderClass} type="range" min={1} max={30} value={player.flowSeconds} aria-valuetext={`${player.flowSeconds} seconds`} aria-describedby={`${helpId}-overlap`} onChange={(event) => player.setFlowSeconds(event.currentTarget.valueAsNumber)} />
          </label>
          <p id={`${helpId}-overlap`} className={helpClass}>Sets how many seconds early the next track starts. Short tracks may use a shorter overlap.</p>
        </div>
        <div>
          <label className="block text-sm">
            <span className="flex justify-center gap-2">Fade strength <span aria-hidden="true" className="text-[#F3C969]">{player.flowStrength}%</span></span>
            <input className={sliderClass} type="range" min={0} max={100} step={5} value={player.flowStrength} aria-valuetext={`${player.flowStrength} percent`} aria-describedby={`${helpId}-strength`} onChange={(event) => player.setFlowStrength(event.currentTarget.valueAsNumber)} />
          </label>
          <p id={`${helpId}-strength`} className={helpClass}>Higher values bring the next track in sooner during the overlap. Lower values keep the current track louder for longer. At 0%, tracks play in sequence.</p>
        </div>
      </fieldset>}
    </section>
  );
}
