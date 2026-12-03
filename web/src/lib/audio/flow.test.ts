import { describe, expect, it } from "vitest";
import { crossfadeGains, crossfadeWindow } from "./flow";

describe("automatic crossfade", () => {
  it("starts with the outgoing track and ends with the incoming track", () => {
    expect(crossfadeGains(4, 4, 1)).toEqual({ outgoing: 1, incoming: 0 });
    const { incoming, outgoing } = crossfadeGains(2, 4, 1);
    expect(incoming).toBeCloseTo(Math.SQRT1_2);
    expect(outgoing ** 2 + incoming ** 2).toBeCloseTo(1);
    expect(crossfadeGains(0, 4, 1)).toEqual({ outgoing: 0, incoming: 1 });
  });

  it("changes the curve with strength while keeping the same window", () => {
    expect(crossfadeGains(2, 4, 0.5).incoming).toBeLessThan(0.5);
    expect(crossfadeGains(0, 4, 0.5)).toEqual({ outgoing: 0, incoming: 1 });
  });

  it("accounts for speed and limits overlap on short recordings", () => {
    expect(crossfadeWindow(4, 1.25, 100, 100)).toBe(5);
    expect(crossfadeWindow(30, 1, 6, 5)).toBe(5 / 3);
  });
});
