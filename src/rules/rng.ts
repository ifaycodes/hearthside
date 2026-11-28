// Seeded 32-bit RNG (mulberry32). The state is a plain number so it can live
// in Game_State. Pure: no globals, no Math.random.

/** Normalize any number to an unsigned 32-bit RNG state. */
export function seedToState(seed: number): number {
  return (Number.isFinite(seed) ? Math.trunc(seed) : 0) >>> 0;
}

/** Draw one float in [0, 1) and return it with the next state. */
export function nextRandom(state: number): { value: number; state: number } {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: next };
}

/**
 * Wrap a state in a `() => number` generator for functions such as
 * `rollDie(rng)`. Read `.state` afterwards to store the advanced state.
 */
export function makeRng(state: number): { next: () => number; readonly state: number } {
  let s = seedToState(state);
  return {
    next: () => {
      const r = nextRandom(s);
      s = r.state;
      return r.value;
    },
    get state() {
      return s;
    },
  };
}
