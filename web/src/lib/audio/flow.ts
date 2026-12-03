export function crossfadeWindow(seconds: number, rate: number, outgoingDuration: number, incomingDuration: number): number {
  return Math.min(seconds * rate, outgoingDuration / 3, incomingDuration / 3);
}

export function crossfadeGains(remaining: number, window: number, strength: number) {
  const progress = Math.max(0, Math.min(1, 1 - remaining / window));
  if (progress === 0) return { outgoing: 1, incoming: 0 };
  if (progress === 1) return { outgoing: 0, incoming: 1 };
  const angle = progress ** (1 + 3 * (1 - strength)) * Math.PI / 2;
  return { outgoing: Math.cos(angle), incoming: Math.sin(angle) };
}
