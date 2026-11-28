import { ANSWER_TIMER_S, newGame, step } from '../rules';
import type { Action, GameEvent, GameState, RejectReason } from '../rules';

export const TICK_INTERVAL_MS = 250;
export const ANSWER_TIMER_MS = ANSWER_TIMER_S * 1000;

/** Action without the fields the shell supplies (`at`, `elapsedMs`). */
export type ActionInput = Action extends infer A
  ? A extends { at: number }
    ? Omit<A, 'at' | 'elapsedMs'>
    : never
  : never;

export interface DispatchResult {
  ok: boolean;
  reason?: RejectReason;
  events: GameEvent[];
}

export type Listener = (state: GameState, events: GameEvent[]) => void;

export interface App {
  getState(): GameState;
  dispatch(action: ActionInput): DispatchResult;
  /** Registers a listener. Returns an unsubscribe function. */
  subscribe(listener: Listener): () => void;
  /** Starts a new playthrough with a fresh seed. Keeps Assist_Mode unless overridden. */
  reset(seed?: number, assistMode?: boolean): void;
  /** Replaces the current state (used by the Demo_Shortcut) and notifies listeners. */
  load(state: GameState, events?: GameEvent[]): void;
  /**
   * Milliseconds left on the Answer_Timer, or null when no timer is running
   * (Assist_Mode, no riddle on screen, help offer pending, or ended).
   */
  getRemainingMs(): number | null;
  /**
   * Holds or resumes the Answer_Timer, e.g. while a Guide line is shown before
   * the timer starts counting. Held time does not count toward the 60 seconds.
   */
  holdTimer(hold: boolean): void;
  /** Stops the tick interval. */
  destroy(): void;
}

export function randomSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}

function turnKey(s: GameState): string {
  const q = s.riddleQueue;
  return `${q.seed}:${q.reshuffleCount}:${q.cursor}:${s.currentRiddleIndex}`;
}

function timerActive(s: GameState): boolean {
  return s.phase === 'playing' && s.ending === null && !s.helpOfferPending && !s.assistMode;
}

export function createApp(seed: number = randomSeed(), now: () => number = () => performance.now()): App {
  let state = newGame(seed);
  const listeners = new Set<Listener>();
  let interval: ReturnType<typeof setInterval> | null = null;

  // Answer_Timer bookkeeping. Time enters the rules only as `at` and `elapsedMs`.
  let running = false;
  let key = '';
  let startedAt = 0;
  let heldTotal = 0;
  let heldSince: number | null = null;

  function elapsed(): number {
    const t = heldSince ?? now();
    return Math.max(0, t - startedAt - heldTotal);
  }

  function restartTimer(): void {
    startedAt = now();
    heldTotal = 0;
    heldSince = null;
  }

  /** Re-evaluates whether the timer runs and whether this is a new turn. */
  function syncTimer(forceRestart = false): void {
    const active = timerActive(state);
    const k = turnKey(state);
    if (active && (!running || forceRestart || k !== key)) restartTimer();
    running = active;
    key = k;
    if (active && interval === null) {
      interval = setInterval(onTick, TICK_INTERVAL_MS);
    } else if (!active && interval !== null) {
      clearInterval(interval);
      interval = null;
    }
  }

  function notify(events: GameEvent[]): void {
    for (const l of [...listeners]) l(state, events);
  }

  function onTick(): void {
    if (!running) return;
    if (heldSince === null && elapsed() >= ANSWER_TIMER_MS) {
      dispatch({ type: 'timeout' });
      return;
    }
    dispatch({ type: 'tick' });
  }

  function dispatch(input: ActionInput): DispatchResult {
    const at = now();
    const action = { ...input, at, elapsedMs: elapsed() } as Action;
    const result = step(state, action);
    if (!result.ok) return { ok: false, reason: result.reason, events: [] };
    const resolved = input.type === 'submitAnswer' || input.type === 'timeout';
    state = result.state;
    syncTimer(resolved);
    notify(result.events);
    return { ok: true, events: result.events };
  }

  return {
    getState: () => state,
    dispatch,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reset(newSeed = randomSeed(), assistMode = state.assistMode) {
      state = newGame(newSeed, assistMode);
      syncTimer(true);
      notify([]);
    },
    load(next, events = []) {
      state = next;
      syncTimer(true);
      notify(events);
    },
    getRemainingMs() {
      if (!running) return null;
      return Math.max(0, ANSWER_TIMER_MS - elapsed());
    },
    holdTimer(hold) {
      if (!running) return;
      if (hold && heldSince === null) {
        heldSince = now();
      } else if (!hold && heldSince !== null) {
        heldTotal += now() - heldSince;
        heldSince = null;
      }
    },
    destroy() {
      if (interval !== null) clearInterval(interval);
      interval = null;
      running = false;
      listeners.clear();
    },
  };
}
