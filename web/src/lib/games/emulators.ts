// Client-safe: pure static data, no fs/env access. There's no real API for
// "which emulator plays this platform" — this is a small hand-maintained
// table standing in for a PC-style System Requirements section, since these
// are console ROMs run through an emulator rather than native PC software.
// Keyed by the exact platform folder name under GAMES_LIBRARY_PATH; an
// unrecognized platform renders nothing rather than a fabricated guess.

export interface EmulatorInfo {
  emulatorName: string;
  note: string;
  downloadUrl: string;
}

const EMULATOR_MAP: Record<string, EmulatorInfo> = {
  PS2: {
    emulatorName: "PCSX2",
    note: "Runs well on PCSX2 with default settings on most mid-range hardware.",
    downloadUrl: "https://pcsx2.net/downloads",
  },
  PS3: {
    emulatorName: "RPCS3",
    note: "Compatibility varies by title — check RPCS3's compatibility list before downloading.",
    downloadUrl: "https://rpcs3.net/download",
  },
  GameCube: {
    emulatorName: "Dolphin",
    note: "Excellent compatibility and performance on Dolphin.",
    downloadUrl: "https://dolphin-emu.org/download/",
  },
  Wii: {
    emulatorName: "Dolphin",
    note: "Excellent compatibility and performance on Dolphin.",
    downloadUrl: "https://dolphin-emu.org/download/",
  },
  "Xbox 360": {
    emulatorName: "Xenia",
    note: "Compatibility varies by title — check Xenia's compatibility list before downloading.",
    downloadUrl: "https://xenia.jp/download/",
  },
  "Nintendo 64": {
    emulatorName: "Project64",
    note: "Widely compatible; some titles benefit from alternate graphics plugins.",
    downloadUrl: "https://www.pj64-emu.com/download",
  },
  SNES: {
    emulatorName: "Snes9x",
    note: "Near-universal compatibility.",
    downloadUrl: "https://www.snes9x.com/downloads.php",
  },
  NES: {
    emulatorName: "Mesen",
    note: "Near-universal compatibility, cycle-accurate emulation.",
    downloadUrl: "https://www.mesen.ca/#Downloads",
  },
  "GameBoy Advance": {
    emulatorName: "mGBA",
    note: "Near-universal compatibility.",
    downloadUrl: "https://mgba.io/downloads.html",
  },
};

export function getEmulatorInfo(platform: string): EmulatorInfo | null {
  return EMULATOR_MAP[platform] ?? null;
}

// For the Support page's "which emulator do I need" table.
export function getAllEmulatorMappings(): (EmulatorInfo & { platform: string })[] {
  return Object.entries(EMULATOR_MAP).map(([platform, info]) => ({ platform, ...info }));
}
