"use client";

import { useEffect, useMemo, useState } from "react";
import { defaultSpectrumSettings, parseSpectrumSettings, sharedSpectrumFrom, type SpectrumSettings } from "@/lib/audio/spectrum";
import type { SpectrumRoom } from "@/components/music/MusicPlayerContext";

const settingsKey = "vrm:spectrum";
const presetKey = "vrm:spectrum:preset";

export function useSpectrumPreferences(room: SpectrumRoom | null) {
  const [settings, setSettings] = useState(defaultSpectrumSettings);
  const [preset, setPreset] = useState<SpectrumSettings | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [followRoom, setFollowRoom] = useState(true);

  const shared = room && !room.isHost && followRoom ? room.settings : null;
  const effectiveSettings = useMemo(() => shared ? { ...settings, ...shared } : settings, [settings, shared]);

  useEffect(() => {
    let mounted = true;
    queueMicrotask(() => {
      if (!mounted) return;
      const read = (key: string) => {
        try {
          const value = localStorage.getItem(key);
          return value ? parseSpectrumSettings(JSON.parse(value)) : null;
        } catch { return null; }
      };
      setSettings(read(settingsKey) ?? defaultSpectrumSettings);
      setPreset(read(presetKey));
      setLoaded(true);
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(settingsKey, JSON.stringify(settings)); } catch { /* Storage can be disabled. */ }
  }, [loaded, settings]);

  return {
    settings,
    effectiveSettings,
    room,
    followRoom,
    onFollowRoom: setFollowRoom,
    onShare: async (share: boolean) => {
      if (!room?.isHost) return false;
      try {
        const response = await fetch(`/api/listen-party/${encodeURIComponent(room.code)}/spectrum`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ settings: share ? sharedSpectrumFrom(settings) : null }),
        });
        return response.ok;
      } catch { return false; }
    },
    hasPreset: preset !== null,
    onChange: (patch: Partial<SpectrumSettings>) => setSettings((current) => ({ ...current, ...patch })),
    onRestore: () => setSettings(defaultSpectrumSettings),
    onLoad: () => { if (preset) setSettings(preset); },
    onSave: () => {
      setPreset(settings);
      try { localStorage.setItem(presetKey, JSON.stringify(settings)); } catch { /* Keep it available for this visit. */ }
    },
  };
}
