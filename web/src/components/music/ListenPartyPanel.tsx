"use client";

import { useState, type FormEvent } from "react";
import type { ListenPartyChatMessage, ListenPartyParticipant, ListenPartySettings } from "@/lib/listenParty/types";
import type { ListenPartyConnectionStatus } from "@/lib/hooks/useListenParty";
import SessionSettingsFields from "@/components/music/SessionSettingsFields";

interface ListenPartyPanelProps {
  roomCode: string;
  connectionStatus: ListenPartyConnectionStatus;
  participants: ListenPartyParticipant[];
  chatLog: ListenPartyChatMessage[];
  onSendChat: (message: string) => void;
  currentUserId: string;
  hostId?: string;
  settings: ListenPartySettings;
  onLeave: () => void;
}

const STATUS_LABEL: Record<ListenPartyConnectionStatus, string> = {
  connecting: "Connecting…",
  connected: "Live",
  disconnected: "Reconnecting…",
  error: "Connection error",
};

export default function ListenPartyPanel({
  roomCode,
  connectionStatus,
  participants,
  chatLog,
  onSendChat,
  currentUserId,
  hostId,
  settings,
  onLeave,
}: ListenPartyPanelProps) {
  const [message, setMessage] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [inviteStatus, setInviteStatus] = useState<"idle" | "copied" | "manual">("idle");
  const [edit, setEdit] = useState<ListenPartySettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [presetStatus, setPresetStatus] = useState<"idle" | "saving" | "saved" | "full" | "error">("idle");
  const connected = connectionStatus === "connected";
  const isHost = hostId === currentUserId;

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    if (!edit || !isHost || saving) return;
    setSaving(true);
    setSaveError(false);
    try {
      const response = await fetch(`/api/listen-party/${roomCode}/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(edit),
      });
      if (!response.ok) throw new Error("Could not save session settings");
      setEdit(null);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  }

  async function saveSetup() {
    if (presetStatus === "saving") return;
    setPresetStatus("saving");
    try {
      const response = await fetch(`/api/listen-party/${roomCode}/preset`, { method: "PUT" });
      setPresetStatus(response.ok ? "saved" : response.status === 409 ? "full" : "error");
    } catch {
      setPresetStatus("error");
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!connected || !message.trim()) return;
    onSendChat(message);
    setMessage("");
  }

  async function shareInvite() {
    const invite = new URL("/home/music", window.location.origin);
    invite.searchParams.set("party", roomCode);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Join my Very Rare session", url: invite.href });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(invite.href);
        setInviteStatus("copied");
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    setInviteStatus("manual");
  }

  if (collapsed) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        aria-label="Show Listen Together"
        title="Show Listen Together"
        className="
          flex
          w-10
          shrink-0
          flex-col
          items-center
          justify-center
          gap-2
          rounded-2xl
          border
          border-white/10
          bg-black/40
          text-white/50
          transition
          hover:text-white
          hud:min-h-11 hud:w-full hud:flex-row
        "
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${connectionStatus === "connected" ? "bg-[#D4AF37]" : "bg-white/40"}`}
        />
        <span className="text-xs [writing-mode:vertical-rl] hud:[writing-mode:horizontal-tb]">Show Session</span>
      </button>
    );
  }

  return (
    <div className="flex h-full w-80 shrink-0 flex-col rounded-2xl border border-white/10 bg-black/40 backdrop-blur-2xl hud:h-[min(26rem,65dvh)] hud:min-h-[14rem] hud:w-full">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-4">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-white">{settings.name}</h2>
          <p className="flex items-center gap-1.5 text-xs text-white/50">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${connectionStatus === "connected" ? "bg-[#D4AF37]" : "bg-white/40"}`}
            />
            {STATUS_LABEL[connectionStatus]} · {participants.length} listening
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={() => void shareInvite()}
            aria-label="Share session invite"
            title="Share session invite"
            className="
              flex
              h-8
              w-8
              items-center
              justify-center
              rounded-full
              border
              border-white/10
              bg-white/5
              text-white/60
              transition
              hover:text-white
              hud:size-11
            "
          >
            {inviteStatus === "copied" ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
                <path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.5 4.5M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L12.5 19.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </button>

          <button
            onClick={() => setCollapsed(true)}
            aria-label="Hide Listen Together"
            title="Hide Listen Together"
            className="
              flex
              h-8
              w-8
              items-center
              justify-center
              rounded-full
              border
              border-white/10
              bg-white/5
              text-white/60
              transition
              hover:text-white
              hud:size-11
            "
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <span className="text-xs text-white/65">Room code</span>
        {/* Selectable text — works as a manual copy fallback even when the
            Clipboard API above is unavailable (e.g. plain http:// on a LAN). */}
        <span className="select-all rounded-md border border-white/10 bg-white/5 px-2.5 py-1 font-mono text-sm tracking-[0.2em] text-[#D4AF37]">
          {roomCode}
        </span>
        <button type="button" onClick={onLeave} className="min-h-11 rounded-full px-2 text-xs font-medium text-red-200 hover:bg-white/10">Leave</button>
      </div>

      {inviteStatus !== "idle" && <p role="status" className="px-4 pt-2 text-xs text-white/70">
        {inviteStatus === "copied" ? "Invite link copied." : "Copy the room code above to invite someone."}
      </p>}

      {(settings.description || settings.controlAccess === "host" || isHost) && (
        <div className="space-y-1 border-b border-white/10 px-4 py-2 text-xs text-white/65">
          {settings.description && <p className="line-clamp-2 wrap-break-word">{settings.description}</p>}
          {settings.controlAccess === "host" && <p>Host controls playback and the queue.</p>}
          {isHost && !edit && (
            <div className="flex flex-wrap gap-x-4">
              <button type="button" onClick={() => { setSaveError(false); setEdit(settings); }}
                className="min-h-9 font-medium text-[#F3C969] hover:underline">Session settings</button>
              <button type="button" onClick={() => void saveSetup()} disabled={presetStatus === "saving"}
                className="min-h-9 font-medium text-[#F3C969] hover:underline">Save setup</button>
            </div>
          )}
          {presetStatus !== "idle" && <p role="status">
            {presetStatus === "saving" ? "Saving session setup…" : presetStatus === "saved" ? "Saved to Sessions."
              : presetStatus === "full" ? "Your saved sessions list is full." : "Couldn’t save the setup. Try again."}
          </p>}
        </div>
      )}

      {isHost && edit && (
        <form onSubmit={saveSettings} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4">
          <SessionSettingsFields settings={edit} onChange={setEdit} />
          {saveError && <p role="alert" className="text-xs text-red-200">Settings couldn’t be saved. Try again.</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEdit(null)} disabled={saving} className="min-h-11 px-2 text-xs text-white/80">Cancel</button>
            <button type="submit" disabled={saving || !edit.name.trim()} className="min-h-11 rounded-full bg-white px-4 text-xs font-semibold text-black disabled:opacity-40">
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      )}

      <div hidden={isHost && edit !== null} className="min-h-0 flex-1 flex-col [&:not([hidden])]:flex">
      <div className="flex flex-wrap gap-1.5 border-b border-white/10 px-4 py-3">
        {participants.length === 0 && (
          <span className="text-xs text-white/40">Waiting for others to join…</span>
        )}
        {participants.map((participant) => (
          <span
            key={participant.jellyfinUserId}
            className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-white/70"
          >
            {participant.jellyfinUsername}
            {participant.jellyfinUserId === currentUserId && " (you)"}
            {participant.jellyfinUserId === hostId && " · Host"}
          </span>
        ))}
      </div>

      <div className="scrollbar-gold min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-4 py-3">
        {chatLog.length === 0 && (
          <p className="text-xs text-white/30">No messages yet — say hi.</p>
        )}
        {chatLog.map((entry) => (
          <p key={entry.id} className="text-sm leading-snug break-words">
            <span
              className={`font-semibold ${entry.jellyfinUserId === currentUserId ? "text-[#D4AF37]" : "text-white/70"}`}
            >
              {entry.jellyfinUsername}
            </span>
            <span className="text-white/50">: </span>
            <span className="text-white/90">{entry.message}</span>
          </p>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-white/10 p-3">
        <input
          type="text"
          aria-label="Session message"
          disabled={!connected}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Send a message…"
          maxLength={500}
          className="
            min-w-0
            flex-1
            rounded-full
            border
            border-white/10
            bg-white/5
            px-3
            py-2
            text-xs
            text-white
            placeholder:text-white/30
            focus:border-[#D4AF37]/40
            focus:outline-none
          "
        />
        <button
          type="submit"
          disabled={!connected || !message.trim()}
          className="
            shrink-0
            rounded-full
            bg-white
            px-3
            py-2
            text-xs
            font-semibold
            text-black
            transition
            hover:bg-white/90
            disabled:cursor-not-allowed
            disabled:opacity-40
          "
        >
          Send
        </button>
      </form>
      </div>
    </div>
  );
}
