import type { ListenPartySettings } from "@/lib/listenParty/types";

export const DEFAULT_LISTEN_PARTY_SETTINGS: ListenPartySettings = {
  name: "Listening Session",
  description: "",
  controlAccess: "everyone",
};

export const SESSION_NAME_LIMIT = 60;
export const SESSION_DESCRIPTION_LIMIT = 200;
export const LISTEN_PARTY_ROOM_CODE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

export function parseListenPartySettings(input: unknown): ListenPartySettings | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { name, description, controlAccess } = input as Partial<Record<keyof ListenPartySettings, unknown>>;
  if (typeof name !== "string" || typeof description !== "string" ||
      (controlAccess !== "everyone" && controlAccess !== "host")) return null;
  const normalizedName = name.trim();
  const normalizedDescription = description.trim();
  if (!normalizedName || normalizedName.length > SESSION_NAME_LIMIT ||
      normalizedDescription.length > SESSION_DESCRIPTION_LIMIT) return null;
  return { name: normalizedName, description: normalizedDescription, controlAccess };
}

export function canControlListenParty(settings: ListenPartySettings, hostId: string | undefined, userId: string): boolean {
  return settings.controlAccess === "everyone" || userId === hostId;
}
