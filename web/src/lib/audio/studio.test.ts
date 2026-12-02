import { describe, expect, it } from "vitest";
import { FLAT_STUDIO_EQ, STUDIO_EQ_PRESETS, STUDIO_FREQUENCIES, isStudioStream, stereoWidthGains } from "./studio";

describe("Studio settings", () => {
  it("covers all ten sliders in every preset", () => {
    expect(STUDIO_FREQUENCIES).toHaveLength(10);
    expect(FLAT_STUDIO_EQ.every((gain) => gain === 0)).toBe(true);
    for (const { gains } of STUDIO_EQ_PRESETS) {
      expect(gains).toHaveLength(10);
      expect(gains.every((gain) => gain >= -12 && gain <= 12)).toBe(true);
    }
  });

  it("widens stereo while preserving centered signals", () => {
    expect(stereoWidthGains(0)).toEqual({ direct: 1, cross: 0 });
    const { direct, cross } = stereoWidthGains(100);
    expect(direct + cross).toBe(1);
    expect(direct - cross).toBe(1.5);
  });

  it("routes only same-origin media through processing", () => {
    const origin = "https://vrm.example";
    expect(isStudioStream("/api/jellyfin/stream/audio", origin)).toBe(true);
    expect(isStudioStream("blob:https://vrm.example/local-audio", origin)).toBe(true);
    expect(isStudioStream("https://remote.example/track.mp3", origin)).toBe(false);
    expect(isStudioStream("", origin)).toBe(false);
  });
});
