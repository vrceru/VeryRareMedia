"use client";

import { useState, type FormEvent } from "react";
import { useMusicPlayer } from "@/components/music/MusicPlayerContext";
import { useStudioRecipes } from "@/lib/hooks/useStudioRecipes";
import { STUDIO_RECIPE_NAME_LIMIT, validStudioLoop, type StudioLoopRange } from "@/lib/audio/studioRecipe";
import { formatTimecode } from "@/lib/playback";

const inputClass = "w-full rounded-lg border border-white/15 bg-black/30 px-3 py-2 text-sm text-white scheme-dark";
const buttonClass = "min-h-11 rounded-full border border-white/20 px-3 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-45";

export default function StudioTrackCreator({ trackId }: { trackId: string }) {
  const player = useMusicPlayer();
  const { recipes, save, remove } = useStudioRecipes(player.accountId, trackId);
  const [recipeId, setRecipeId] = useState("");
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [notice, setNotice] = useState("");
  const hasPoints = start !== "" || end !== "";
  const points = { start: Number(start), end: Number(end) };
  const range = start !== "" && end !== "" && validStudioLoop(points, player.duration) ? points : null;
  const inSession = player.spectrumRoom !== null;

  function choose(id: string) {
    const recipe = recipes.find((item) => item.id === id);
    setRecipeId(recipe?.id ?? "");
    setName(recipe?.name ?? "");
    setStart(recipe?.loop ? String(recipe.loop.start) : "");
    setEnd(recipe?.loop ? String(recipe.loop.end) : "");
    setNotice("");
  }

  function previewLoop(loop: StudioLoopRange) {
    if (!player.changeStudioLoop(loop)) {
      setNotice("This loop isn’t available for the current track.");
      return;
    }
    player.play();
    setNotice("");
  }

  function apply() {
    const recipe = recipes.find((item) => item.id === recipeId);
    if (!recipe || inSession) return;
    if (!player.studioEnabled) void player.toggleStudio();
    player.setStudioGains(recipe.gains);
    player.setStudioBass(recipe.bass);
    player.setStudioWidth(recipe.width);
    player.setStudioRate(recipe.rate);
    player.setPreservePitch(recipe.preservePitch);
    if (recipe.loop) {
      previewLoop(recipe.loop);
    } else {
      player.changeStudioLoop(null);
      player.play();
      setNotice("");
    }
  }

  function saveRecipe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || (hasPoints && !range)) return;
    const id = recipeId || Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
    const result = save({
      id, trackId, name, loop: range,
      gains: player.studioGains, bass: player.studioBass,
      width: player.studioWidth, rate: player.studioRate, preservePitch: player.preservePitch,
    });
    if (result === "saved") {
      setRecipeId(id);
      setNotice("Recipe saved on this device.");
    } else {
      setNotice(result === "limit" ? "Delete a saved recipe to make room for another." : "Couldn’t save this recipe.");
    }
  }

  function deleteRecipe() {
    if (!recipeId) return;
    if (!remove(recipeId)) {
      setNotice("Couldn’t delete this recipe.");
      return;
    }
    choose("");
    setNotice("Recipe deleted.");
  }

  return (
    <details className="rounded-2xl border border-white/15 bg-black/20 text-left">
      <summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-semibold text-white">Track Creator</summary>
      <form onSubmit={saveRecipe} className="space-y-3 border-t border-white/10 px-4 py-3">
        <p className="text-xs text-white/65">Save a named version of this track’s Studio settings and optional loop on this device.</p>
        {recipes.length > 0 && (
          <label className="block space-y-1 text-xs text-white/80">
            <span>Saved recipe</span>
            <select className={inputClass} value={recipeId} onChange={(event) => choose(event.target.value)}>
              <option value="">New recipe</option>
              {recipes.map((recipe) => <option key={recipe.id} value={recipe.id}>{recipe.name}</option>)}
            </select>
          </label>
        )}
        <label className="block space-y-1 text-xs text-white/80">
          <span>Recipe name</span>
          <input className={inputClass} required maxLength={STUDIO_RECIPE_NAME_LIMIT} value={name}
            onChange={(event) => setName(event.target.value)} />
        </label>
        <fieldset className="grid grid-cols-2 gap-2">
          <legend className="mb-1 text-xs font-medium text-white/80">Loop range</legend>
          <label className="min-w-0 space-y-1 text-xs text-white/75">
            <span>Start in seconds</span>
            <input aria-invalid={hasPoints && !range ? true : undefined} className={inputClass} type="number" min={0} step={0.01}
              value={start} onChange={(event) => setStart(event.target.value)} />
          </label>
          <label className="min-w-0 space-y-1 text-xs text-white/75">
            <span>End in seconds</span>
            <input aria-invalid={hasPoints && !range ? true : undefined} className={inputClass} type="number" min={0} step={0.01}
              value={end} onChange={(event) => setEnd(event.target.value)} />
          </label>
          <button type="button" className={buttonClass} disabled={player.duration <= 0} onClick={() => setStart((Math.floor(player.currentTime * 100) / 100).toString())}>Mark start</button>
          <button type="button" className={buttonClass} disabled={player.duration <= 0} onClick={() => setEnd((Math.floor(player.currentTime * 100) / 100).toString())}>Mark end</button>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} disabled={!range || inSession} onClick={() => range && previewLoop(range)}>Preview loop</button>
          {player.studioLoop && <button type="button" className={buttonClass} onClick={() => player.changeStudioLoop(null)}>Stop loop</button>}
          <button type="submit" className={buttonClass} disabled={!name.trim() || (hasPoints && !range)}>{recipeId ? "Update recipe" : "Save recipe"}</button>
          {recipeId && <>
            <button type="button" className={buttonClass} disabled={inSession} onClick={apply}>Play recipe</button>
            <button type="button" className={buttonClass} onClick={deleteRecipe}>Delete recipe</button>
          </>}
        </div>
        {inSession && <p className="text-xs text-white/65">Preview recipes after leaving the session.</p>}
        {hasPoints && !range && <p className="text-xs text-white/65">Set a range of at least 0.25 seconds within the track.</p>}
        {player.studioLoop && <p className="text-xs text-[#F3C969]">Looping {formatTimecode(player.studioLoop.start)}–{formatTimecode(player.studioLoop.end)}</p>}
        {notice && <p role="status" className="text-xs text-white/75">{notice}</p>}
      </form>
    </details>
  );
}
