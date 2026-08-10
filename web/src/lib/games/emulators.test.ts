import { describe, expect, it } from "vitest";
import { getAllEmulatorMappings, getEmulatorInfo } from "@/lib/games/emulators";

describe("emulators", () => {
  it("returns emulator info, including a download URL, for a known platform", () => {
    expect(getEmulatorInfo("PS2")).toEqual({
      emulatorName: "PCSX2",
      note: "Runs well on PCSX2 with default settings on most mid-range hardware.",
      downloadUrl: "https://pcsx2.net/downloads",
    });
  });

  it("returns null for an unrecognized platform rather than guessing", () => {
    expect(getEmulatorInfo("Atari 2600")).toBeNull();
  });

  it("gives every mapping a real https download URL", () => {
    const mappings = getAllEmulatorMappings();
    expect(mappings.length).toBeGreaterThan(0);
    for (const mapping of mappings) {
      expect(mapping.downloadUrl).toMatch(/^https:\/\//);
    }
  });

  it("lists every mapping with its platform key included", () => {
    const mappings = getAllEmulatorMappings();
    expect(mappings.find((m) => m.platform === "PS2")).toEqual({
      platform: "PS2",
      emulatorName: "PCSX2",
      note: "Runs well on PCSX2 with default settings on most mid-range hardware.",
      downloadUrl: "https://pcsx2.net/downloads",
    });
  });
});
