"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { parseStudioRecipe, STUDIO_RECIPE_LIMIT, type StudioRecipe } from "@/lib/audio/studioRecipe";

const CHANGE_EVENT = "vrm:studio-recipes-change";
const getServerSnapshot = () => "";

function read(raw: string): StudioRecipe[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value)
      ? value.slice(0, STUDIO_RECIPE_LIMIT).map(parseStudioRecipe).filter((recipe) => recipe !== null)
      : [];
  } catch {
    return [];
  }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

export function useStudioRecipes(accountId: string, trackId: string) {
  const key = `vrm:studio-recipes:${accountId}`;
  const snapshot = useCallback(() => {
    try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
  }, [key]);
  const raw = useSyncExternalStore(subscribe, snapshot, getServerSnapshot);
  const recipes = useMemo(() => read(raw).filter((recipe) => recipe.trackId === trackId), [raw, trackId]);

  function write(recipes: StudioRecipe[]): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(recipes));
      window.dispatchEvent(new Event(CHANGE_EVENT));
      return true;
    } catch {
      return false;
    }
  }

  function save(input: StudioRecipe): "saved" | "limit" | "invalid" | "unavailable" {
    const recipe = parseStudioRecipe(input);
    if (!recipe || recipe.trackId !== trackId) return "invalid";
    const existing = read(snapshot());
    const next = existing.filter((item) => item.id !== recipe.id);
    if (next.length >= STUDIO_RECIPE_LIMIT) return "limit";
    return write([recipe, ...next]) ? "saved" : "unavailable";
  }

  function remove(id: string): boolean {
    return write(read(snapshot()).filter((recipe) => recipe.trackId !== trackId || recipe.id !== id));
  }

  return { recipes, save, remove };
}
