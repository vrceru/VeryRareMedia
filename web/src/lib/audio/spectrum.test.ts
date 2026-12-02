import { describe, expect, it } from "vitest";
import { defaultSpectrumSettings, parseSpectrumSettings, spectrumSceneFor } from "./spectrum";

describe("Spectrum preferences", () => {
  it("clamps valid numeric values and ignores invalid or unknown values", () => {
    const settings = parseSpectrumSettings({ scene: "bad", intensity: 240, speed: -20, sensitivity: 180, reducedMotion: "true" });
    expect(settings).toMatchObject({ scene: "liquid", intensity: 100, speed: 0, sensitivity: 180, reducedMotion: false });
  });

  it("uses a consistent automatic scene for the same track", () => {
    const settings = { ...defaultSpectrumSettings, automatic: true };
    expect(spectrumSceneFor(settings, "track-1")).toBe(spectrumSceneFor(settings, "track-1"));
    expect(spectrumSceneFor({ ...settings, automatic: false, scene: "wave" }, "track-1").id).toBe("wave");
  });
});
