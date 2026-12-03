import { describe, expect, it } from "vitest";
import { FLAT_STUDIO_EQ } from "./studio";
import { parseStudioRecipe, validStudioLoop } from "./studioRecipe";

const recipe = {
  id: "variant-1", trackId: "jellyfin-track", name: "  Night Edit  ", gains: FLAT_STUDIO_EQ,
  bass: 30, width: 20, rate: 0.85, preservePitch: true, loop: { start: 30, end: 45 },
};

describe("Studio track recipes", () => {
  it("keeps a recipe tied to its original track with a trimmed name and exact cue points", () => {
    expect(parseStudioRecipe(recipe)).toEqual({ ...recipe, name: "Night Edit" });
  });

  it("rejects invalid effects and loop values from storage", () => {
    expect(parseStudioRecipe({ ...recipe, rate: Infinity })).toBeNull();
    expect(parseStudioRecipe({ ...recipe, gains: [0] })).toBeNull();
    expect(parseStudioRecipe({ ...recipe, loop: { start: 45, end: 30 } })).toBeNull();
  });

  it("rejects unknown durations and loops beyond the active recording", () => {
    expect(validStudioLoop(recipe.loop, Infinity)).toBe(false);
    expect(validStudioLoop(recipe.loop, 44)).toBe(false);
    expect(validStudioLoop({ start: 44, end: 44.1 }, 45)).toBe(false);
    expect(validStudioLoop(recipe.loop, 45)).toBe(true);
  });
});
