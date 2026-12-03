import { STUDIO_FREQUENCIES } from "./studio";

export interface StudioLoopRange {
  start: number;
  end: number;
}

export interface StudioRecipe {
  id: string;
  trackId: string;
  name: string;
  gains: readonly number[];
  bass: number;
  width: number;
  rate: number;
  preservePitch: boolean;
  loop: StudioLoopRange | null;
}

export const STUDIO_RECIPE_NAME_LIMIT = 60;
export const STUDIO_RECIPE_LIMIT = 40;

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

export function validStudioLoop(value: unknown, duration: number): value is StudioLoopRange {
  const loop = object(value);
  return Number.isFinite(duration) && !!loop && inRange(loop.start, 0, duration) &&
    inRange(loop.end, 0, duration) && loop.end - loop.start >= 0.25;
}

export function parseStudioRecipe(input: unknown): StudioRecipe | null {
  const data = object(input);
  if (!data || typeof data.id !== "string" || !data.id || typeof data.trackId !== "string" || !data.trackId ||
      typeof data.name !== "string" || !data.name.trim() || data.name.trim().length > STUDIO_RECIPE_NAME_LIMIT ||
      !Array.isArray(data.gains) || data.gains.length !== STUDIO_FREQUENCIES.length ||
      !data.gains.every((gain: unknown) => inRange(gain, -12, 12)) ||
      !inRange(data.bass, 0, 100) || !inRange(data.width, 0, 100) || !inRange(data.rate, 0.75, 1.5) ||
      typeof data.preservePitch !== "boolean" ||
      (data.loop !== null && !validStudioLoop(data.loop, Number.MAX_SAFE_INTEGER))) return null;
  return {
    id: data.id,
    trackId: data.trackId,
    name: data.name.trim(),
    gains: data.gains,
    bass: data.bass,
    width: data.width,
    rate: data.rate,
    preservePitch: data.preservePitch,
    loop: data.loop,
  };
}
