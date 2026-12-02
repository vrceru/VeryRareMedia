export interface MusicQueue<T> {
  tracks: readonly T[];
  order: number[];
  normalOrder: number[];
  index: number;
  selection: number;
  shuffle: boolean;
}

export function emptyMusicQueue<T>(): MusicQueue<T> {
  return { tracks: [], order: [], normalOrder: [], index: 0, selection: 0, shuffle: false };
}

// Pass a seed from the action so React can replay state updates deterministically.
function shuffled(order: number[], seed: number): number[] {
  const result = [...order];
  let random = seed;
  for (let index = result.length - 1; index > 0; index--) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    const swapWith = Math.floor((random / 2 ** 32) * (index + 1));
    [result[index], result[swapWith]] = [result[swapWith], result[index]];
  }
  return result;
}

export function startMusicQueue<T>(
  current: MusicQueue<T>,
  tracks: readonly T[],
  index: number,
  seed: number,
  preserveOrder = false,
): MusicQueue<T> {
  if (tracks.length === 0) return current;
  const start = Number.isFinite(index)
    ? Math.max(0, Math.min(Math.trunc(index), tracks.length - 1))
    : 0;
  const order = tracks.map((_, position) => position);
  const shuffle = current.shuffle && !preserveOrder;
  return {
    tracks,
    order: shuffle ? [start, ...shuffled(order.filter((position) => position !== start), seed)] : order,
    normalOrder: order,
    index: shuffle ? 0 : start,
    selection: current.selection + 1,
    shuffle,
  };
}

export function toggleMusicShuffle<T>(current: MusicQueue<T>, seed: number): MusicQueue<T> {
  const shuffle = !current.shuffle;
  const played = current.order.slice(0, current.index + 1);
  const remaining = current.order.slice(current.index + 1);
  const upcoming = new Set(remaining);
  return {
    ...current,
    shuffle,
    order: [...played, ...(shuffle
      ? shuffled(remaining, seed)
      : current.normalOrder.filter((position) => upcoming.has(position)))],
  };
}

export function selectMusicQueueIndex<T>(current: MusicQueue<T>, index: number): MusicQueue<T> {
  if (!Number.isInteger(index) || index < 0 || index >= current.order.length) return current;
  return { ...current, index, selection: current.selection + 1 };
}

export function removeUpcomingMusic<T>(current: MusicQueue<T>, offset: number): MusicQueue<T> {
  const index = current.index + 1 + offset;
  if (!Number.isInteger(offset) || offset < 0 || index >= current.order.length) return current;
  const order = [...current.order];
  order.splice(index, 1);
  return { ...current, order, normalOrder: current.shuffle ? current.normalOrder : order };
}

export function reorderUpcomingMusic<T>(current: MusicQueue<T>, upcoming: number[]): MusicQueue<T> {
  const cutoff = current.index + 1;
  const existing = current.order.slice(cutoff);
  if (upcoming.length !== existing.length) return current;
  const allowed = new Set(existing);
  if (!upcoming.every((entry) => allowed.delete(entry))) return current;
  if (upcoming.every((entry, index) => entry === existing[index])) return current;
  const order = [...current.order.slice(0, cutoff), ...upcoming];
  return { ...current, order, normalOrder: current.shuffle ? current.normalOrder : order };
}
