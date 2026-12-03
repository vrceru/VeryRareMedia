"use client";

import type { ListenPartySettings } from "@/lib/listenParty/types";
import { SESSION_DESCRIPTION_LIMIT, SESSION_NAME_LIMIT } from "@/lib/listenParty/settings";

const fieldClass = "mt-1 w-full rounded-lg border border-white/15 bg-black/35 px-3 py-2 text-sm text-white scheme-dark";

export default function SessionSettingsFields({ settings, onChange }: {
  settings: ListenPartySettings;
  onChange: (settings: ListenPartySettings) => void;
}) {
  return (
    <div className="space-y-2 text-sm text-white/80">
      <label className="block">
        Session name
        <input className={fieldClass} value={settings.name} maxLength={SESSION_NAME_LIMIT} required
          onChange={(event) => onChange({ ...settings, name: event.currentTarget.value })} />
      </label>
      <label className="block">
        Description
        <textarea className={fieldClass} rows={2} value={settings.description} maxLength={SESSION_DESCRIPTION_LIMIT}
          onChange={(event) => onChange({ ...settings, description: event.currentTarget.value })} />
      </label>
      <label className="block">
        Who can control playback and the queue?
        <select className={fieldClass} value={settings.controlAccess}
          onChange={(event) => onChange({ ...settings, controlAccess: event.currentTarget.value === "host" ? "host" : "everyone" })}>
          <option value="everyone">Everyone in the room</option>
          <option value="host">Host only</option>
        </select>
      </label>
    </div>
  );
}
