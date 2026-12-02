export const STUDIO_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;
export const FLAT_STUDIO_EQ: readonly number[] = STUDIO_FREQUENCIES.map(() => 0);

export const STUDIO_EQ_PRESETS = [
  { id: "flat", label: "Flat", gains: FLAT_STUDIO_EQ },
  { id: "bass", label: "Bass Boost", gains: [6, 5, 3, 1, 0, 0, 0, 0, 0, 0] },
  { id: "vocal", label: "Vocal Clarity", gains: [-3, -2, -1, 0, 1, 3, 4, 3, 1, 0] },
  { id: "cinematic", label: "Cinematic", gains: [4, 3, 1, -1, -2, 0, 2, 3, 3, 2] },
  { id: "treble", label: "Treble Boost", gains: [0, 0, 0, 0, 0, 1, 2, 3, 5, 5] },
] as const;

export function stereoWidthGains(percent: number) {
  const width = 1 + 0.5 * Math.min(100, Math.max(0, percent)) / 100;
  return { direct: (1 + width) / 2, cross: (1 - width) / 2 };
}

export function isStudioStream(src: string, origin: string): boolean {
  if (!src) return false;
  try {
    const url = new URL(src, origin);
    return url.origin === origin && ["http:", "https:", "blob:"].includes(url.protocol);
  } catch {
    return false;
  }
}
