export const spectrumScenes = [
  { id: "liquid", name: "Liquid Light", colors: ["#351c51", "#e25aa6", "#fcc993"] },
  { id: "particles", name: "Ember Field", colors: ["#32162b", "#ef6351", "#ffcb77"] },
  { id: "geometry", name: "Prism", colors: ["#181d52", "#8064ff", "#ffabe5"] },
  { id: "landscape", name: "Afterglow", colors: ["#211544", "#a361df", "#ff946e"] },
  { id: "object", name: "Orbital", colors: ["#0b3444", "#51c6ec", "#d7ffec"] },
  { id: "hyperspace", name: "Star Drift", colors: ["#151c47", "#678fff", "#f4edff"] },
  { id: "wave", name: "Silk Wave", colors: ["#281439", "#bb7fdd", "#fff2cd"] },
  { id: "atmosphere", name: "Night Bloom", colors: ["#142d35", "#63ddbe", "#f0c776"] },
  { id: "bars", name: "City Lights", colors: ["#301b47", "#ba72f0", "#ffd69b"] },
] as const;

export type SpectrumScene = (typeof spectrumScenes)[number]["id"];
export type SpectrumPalette = "scene" | "gold" | "violet" | "arctic";

export const spectrumPalettes: Record<Exclude<SpectrumPalette, "scene">, readonly [string, string, string]> = {
  gold: ["#281a11", "#ce844d", "#ffe4a0"],
  violet: ["#251540", "#9466ef", "#f4bbec"],
  arctic: ["#0b2a45", "#47b9e8", "#e2fff6"],
};

export interface SpectrumSettings {
  enabled: boolean;
  scene: SpectrumScene;
  automatic: boolean;
  intensity: number;
  sensitivity: number;
  speed: number;
  palette: SpectrumPalette;
  brightness: number;
  beat: number;
  smoothing: number;
  environment: "color" | "artwork" | "dark";
  quality: "low" | "balanced" | "high";
  reducedMotion: boolean;
  withLyrics: boolean;
}

export type SharedSpectrum = Omit<SpectrumSettings, "quality" | "reducedMotion" | "enabled" | "withLyrics">;

export function sharedSpectrumFrom(value: unknown): SharedSpectrum {
  const { scene, automatic, intensity, sensitivity, speed, palette, brightness, beat, smoothing, environment } = parseSpectrumSettings(value);
  return { scene, automatic, intensity, sensitivity, speed, palette, brightness, beat, smoothing, environment };
}

export const defaultSpectrumSettings: SpectrumSettings = {
  enabled: true, scene: "liquid", automatic: false, intensity: 75, sensitivity: 100, speed: 100,
  palette: "scene", brightness: 85, beat: 65, smoothing: 80, environment: "color",
  quality: "balanced", reducedMotion: false, withLyrics: false,
};

export function parseSpectrumSettings(value: unknown): SpectrumSettings {
  if (!value || typeof value !== "object") return { ...defaultSpectrumSettings };
  const data = value as Record<string, unknown>;
  const result = { ...defaultSpectrumSettings };
  for (const key of ["enabled", "automatic", "reducedMotion", "withLyrics"] as const) {
    if (typeof data[key] === "boolean") result[key] = data[key];
  }
  for (const key of ["intensity", "sensitivity", "speed", "brightness", "beat", "smoothing"] as const) {
    const number = data[key];
    const limit = key === "sensitivity" || key === "speed" ? 200 : 100;
    if (typeof number === "number" && Number.isFinite(number)) result[key] = Math.max(0, Math.min(limit, number));
  }
  const scene = spectrumScenes.find((option) => option.id === data.scene);
  if (scene) result.scene = scene.id;
  if (data.palette === "gold" || data.palette === "violet" || data.palette === "arctic") result.palette = data.palette;
  if (data.environment === "artwork" || data.environment === "dark") result.environment = data.environment;
  if (data.quality === "low" || data.quality === "high") result.quality = data.quality;
  return result;
}

export function spectrumSceneFor(settings: SpectrumSettings, trackId: string) {
  if (!settings.automatic) return spectrumScenes.find(({ id }) => id === settings.scene) ?? spectrumScenes[0];
  let hash = 0;
  for (const char of trackId) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return spectrumScenes[hash % spectrumScenes.length];
}
