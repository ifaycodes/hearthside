// Riddle_Queue construction and reshuffle. Pure: no DOM, no Math.random.
import { RIDDLES } from '../data/riddles';
import { makeRng, nextRandom, seedToState } from './rng';
import type { Riddle, RiddleQueueState } from './types';

function shuffle<T>(items: readonly T[], next: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * One slice: exactly `stake` distinct Hard_Riddles plus every normal riddle,
 * shuffled so Hard_Riddles land at hidden positions anywhere in the slice.
 * `stake` is clamped to the number of hard riddles in the bank.
 */
function buildSlice(
  seed: number,
  stake: number,
  bank: readonly Riddle[],
): { ids: string[]; hard: number[] } {
  const { next } = makeRng(seed);
  const hardPool = shuffle(bank.filter((r) => r.difficulty === 'hard'), next);
  const normals = bank.filter((r) => r.difficulty === 'normal');
  const count = Math.max(0, Math.min(Math.trunc(stake), hardPool.length));
  const chosen = hardPool.slice(0, count);
  const mixed = shuffle<Riddle>([...chosen, ...normals], next);
  const ids = mixed.map((r) => r.id);
  const hard: number[] = [];
  mixed.forEach((r, i) => {
    if (r.difficulty === 'hard') hard.push(i);
  });
  return { ids, hard };
}

/** Build the initial queue with exactly `stake` Hard_Riddles. */
export function buildRiddleQueue(
  seed: number,
  stake: number,
  bank: readonly Riddle[] = RIDDLES,
): RiddleQueueState {
  const s = seedToState(seed);
  const { ids, hard } = buildSlice(s, stake, bank);
  return {
    seed: s,
    order: ids,
    hardPositions: new Set(hard),
    cursor: 0,
    reshuffleCount: 0,
  };
}

/**
 * If the cursor has reached the end, append a freshly shuffled slice using a
 * seed derived from nextRandom(rngState). Returns the (possibly new) queue and
 * the advanced rngState. A riddle is always available at `cursor` afterwards.
 */
export function ensureRiddleAvailable(
  queue: RiddleQueueState,
  rngState: number,
  stake: number,
  bank: readonly Riddle[] = RIDDLES,
): { queue: RiddleQueueState; rngState: number } {
  if (queue.cursor < queue.order.length) return { queue, rngState };
  const r = nextRandom(rngState);
  const seed = seedToState(Math.floor(r.value * 2 ** 32));
  const { ids, hard } = buildSlice(seed, stake, bank);
  const offset = queue.order.length;
  const hardPositions = new Set(queue.hardPositions);
  for (const i of hard) hardPositions.add(offset + i);
  return {
    queue: {
      seed,
      order: [...queue.order, ...ids],
      hardPositions,
      cursor: queue.cursor,
      reshuffleCount: queue.reshuffleCount + 1,
    },
    rngState: r.state,
  };
}
