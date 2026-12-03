import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getListenPartyPreset, listListenPartyPresets, saveListenPartyPreset } from "./presets";
import type { ListenPartyPreset } from "./types";

const setup: ListenPartyPreset = {
  id: "ABCDEF-1760000000000",
  savedAt: 1760000000000,
  settings: { name: "Late Night", description: "An album session", controlAccess: "host" },
  queue: [{ id: "track-id", title: "First song" }],
  queueIndex: 0,
  spectrum: null,
};

describe("saved listening sessions", () => {
  let folder: string;
  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), "vrm-sessions-"));
    vi.stubEnv("LISTEN_PARTY_DATA_PATH", folder);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(folder, { recursive: true, force: true });
  });

  it("keeps a preset tied to the account that saved it", async () => {
    expect(await saveListenPartyPreset("alice", setup)).toBe(true);
    expect(await getListenPartyPreset("alice", setup.id)).toEqual(setup);
    expect(await getListenPartyPreset("bob", setup.id)).toBeNull();
    expect(await getListenPartyPreset("alice", "../other-account")).toBeNull();
    expect(await listListenPartyPresets("alice")).toEqual([{
      id: setup.id, settings: setup.settings, savedAt: setup.savedAt, trackCount: 1,
    }]);
    expect(await listListenPartyPresets("bob")).toEqual([]);
  });

  it("updates a saved room atomically when two saves overlap", async () => {
    const updated = { ...setup, settings: { ...setup.settings, name: "Midnight" } };
    await Promise.all([saveListenPartyPreset("alice", setup), saveListenPartyPreset("alice", updated)]);
    expect(await getListenPartyPreset("alice", setup.id)).toEqual(updated);
    expect(await listListenPartyPresets("alice")).toHaveLength(1);
  });
});
