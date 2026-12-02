export function crossfadeWindow(seconds: number, rate: number, outgoingDuration: number, incomingDuration: number): number {
  return Math.min(seconds * rate, outgoingDuration / 3, incomingDuration / 3);
}

export function crossfadeGains(remaining: number, window: number, strength: number) {
  const progress = Math.max(0, Math.min(1, 1 - remaining / window));
  const incoming = progress ** (1 + 3 * (1 - strength));
  return { outgoing: 1 - incoming, incoming };
}
