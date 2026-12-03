import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseListenPartySettings } from "@/lib/listenParty/settings";
import type { ListenPartyPreset, ListenPartyPresetSummary } from "@/lib/listenParty/types";

const PRESET_ID = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}-\d{13}$/;
const MAX_PRESETS = 30;
const globalForPresetWrites = globalThis as typeof globalThis & { vrmPresetWrites?: Map<string, Promise<unknown>> };
const writes = globalForPresetWrites.vrmPresetWrites ??= new Map();

function directory(userId: string): string {
  const root = process.env.LISTEN_PARTY_DATA_PATH?.trim() || "/app/data/listen-parties";
  const account = createHash("sha256").update(userId).digest("hex");
  return path.join(/* turbopackIgnore: true */ root, account);
}

function missing(error: unknown): boolean {
  return !!error && typeof error === "object" && "code" in error && error.code === "ENOENT";
}

async function presetFiles(folder: string): Promise<string[]> {
  try {
    return (await readdir(folder)).filter((file) => file.endsWith(".json") && PRESET_ID.test(file.slice(0, -5)));
  } catch (error) {
    if (missing(error)) return [];
    throw error;
  }
}

export async function getListenPartyPreset(userId: string, id: string): Promise<ListenPartyPreset | null> {
  if (!PRESET_ID.test(id)) return null;
  let raw: string;
  try {
    raw = await readFile(path.join(directory(userId), `${id}.json`), "utf8");
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
  const value = JSON.parse(raw) as Partial<ListenPartyPreset> | null;
  const settings = parseListenPartySettings(value?.settings);
  if (!value || value.id !== id || !settings || typeof value.savedAt !== "number" ||
      typeof value.queueIndex !== "number" || !Number.isInteger(value.queueIndex) ||
      !Array.isArray(value.queue) || value.queue.length === 0 ||
      !value.queue.every((track) => typeof track?.id === "string" && typeof track.title === "string")) return null;
  return {
    id, settings, savedAt: value.savedAt, queueIndex: value.queueIndex,
    queue: value.queue, spectrum: value.spectrum ?? null,
  };
}

export async function listListenPartyPresets(userId: string): Promise<ListenPartyPresetSummary[]> {
  const files = await presetFiles(directory(userId));
  const presets = await Promise.all(files.map((file) => getListenPartyPreset(userId, file.slice(0, -5))));
  return presets.flatMap((preset) => preset
    ? [{ id: preset.id, savedAt: preset.savedAt, settings: preset.settings, trackCount: preset.queue.length }]
    : []).sort((a, b) => b.savedAt - a.savedAt);
}

export async function saveListenPartyPreset(userId: string, preset: ListenPartyPreset): Promise<boolean> {
  if (!PRESET_ID.test(preset.id)) throw new Error("Invalid saved session ID");
  const folder = directory(userId);
  const file = `${preset.id}.json`;
  const work = (writes.get(folder) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const files = await presetFiles(folder);
    if (files.length >= MAX_PRESETS && !files.includes(file)) return false;
    await mkdir(folder, { recursive: true, mode: 0o700 });
    const temp = path.join(folder, `.${randomUUID()}.tmp`);
    try {
      await writeFile(temp, JSON.stringify(preset), { mode: 0o600, flag: "wx" });
      await rename(temp, path.join(folder, file));
    } catch (error) {
      await unlink(temp).catch(() => {});
      throw error;
    }
    return true;
  });
  writes.set(folder, work);
  try {
    return await work;
  } finally {
    if (writes.get(folder) === work) writes.delete(folder);
  }
}
