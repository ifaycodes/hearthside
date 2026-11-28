// Demo_Shortcut state builder. Pure: replays valid actions through `step`, so
// every jump obeys the normal rules and the Requirement 17 invariants hold by
// construction. No DOM, timers or clock reads; time enters as `now`.
import { currentRiddle, newGame, step } from './reducer';
import { DRIFT_MAX, STEP_COUNT } from './constants';
import type { EndingKind, GameEvent, GameState } from './types';

export type DemoTarget =
  | 'openingChoices'
  | 'highDrift'
  | 'exitEnding'
  | 'swapEnding'
  | 'pulledEnding';

export const DEMO_TARGETS: readonly DemoTarget[] = [
  'openingChoices',
  'highDrift',
  'exitEnding',
  'swapEnding',
  'pulledEnding',
];

export type DemoResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; reason: string };

/** Upper bound on replayed turns; an exit needs at most 13 true answers. */
const MAX_TURNS = 40;
const TIMEOUT_MS = 60_000;

interface Replay {
  state: GameState;
  events: GameEvent[];
}

type Answer = 'true' | 'decoy' | 'timeout';

/** Applies one action. Returns null when the reducer rejects it. */
function play(r: Replay | null, answer: Answer, now: number): Replay | null {
  if (!r) return null;
  let res;
  if (answer === 'timeout') {
    res = step(r.state, { type: 'timeout', elapsedMs: TIMEOUT_MS, at: now });
  } else {
    const riddle = currentRiddle(r.state);
    if (!riddle) return null;
    const text = answer === 'true' ? riddle.trueAnswer.canonical : riddle.decoyAnswer.canonical;
    res = step(r.state, { type: 'submitAnswer', text, elapsedMs: 0, at: now });
  }
  // Only the latest step's events are kept: the shell reacts to them (cues, Token move), so a jump must not replay the whole path.
  return res.ok ? { state: res.state, events: res.events } : null;
}

/** Newgame, Stake 3, Guide_Path: the first riddle is showing. */
function startPlaying(seed: number, now: number): Replay | null {
  let state = newGame(seed);
  for (const action of [
    { type: 'pickStake', value: 3, at: now },
    { type: 'choosePath', path: 'guide', at: now },
  ] as const) {
    const res = step(state, action);
    if (!res.ok) return null;
    state = res.state;
  }
  // No events: the shell would treat pathChosen as a request to play the gate video.
  return { state, events: [] };
}

/** Repeats `answer` until an ending is reached or the turn bound runs out. */
function playUntilEnd(r: Replay | null, answer: Answer, now: number): Replay | null {
  for (let i = 0; r && i < MAX_TURNS; i++) {
    if (r.state.ending !== null) return r;
    r = play(r, answer, now);
  }
  return r && r.state.ending !== null ? r : null;
}

function build(target: DemoTarget, seed: number, now: number): Replay | null {
  if (target === 'openingChoices') return { state: newGame(seed), events: [] };

  const start = startPlaying(seed, now);
  switch (target) {
    case 'highDrift':
      // Drift 2 with Drift_Side set; no events, so no cue or gate video plays on load.
      return withNoEvents(play(play(start, 'timeout', now), 'timeout', now));
    case 'exitEnding':
      return expectEnding(playUntilEnd(start, 'true', now), 'exit');
    case 'swapEnding':
      return expectEnding(playUntilEnd(start, 'decoy', now), 'swap');
    case 'pulledEnding':
      return expectEnding(playUntilEnd(start, 'timeout', now), 'pulled');
  }
}

function withNoEvents(r: Replay | null): Replay | null {
  return r && { state: r.state, events: [] };
}

function expectEnding(r: Replay | null, kind: EndingKind): Replay | null {
  return r && r.state.ending === kind ? r : null;
}

/** True when `s` satisfies the Requirement 17 invariants a jump must respect. */
export function isValidDemoState(s: GameState): boolean {
  const inRange = (n: number, lo: number, hi: number): boolean => Number.isInteger(n) && n >= lo && n <= hi;
  if (!inRange(s.step, 0, STEP_COUNT) || !inRange(s.drift, 0, DRIFT_MAX)) return false;
  if ((s.ending !== null) !== (s.phase === 'ended')) return false;
  if ((s.drift === 0) !== (s.driftSide === null)) return false;
  // A Pulled_Ending needs Drift 3; no other ending is reached at Drift 3.
  if ((s.ending === 'pulled') !== (s.drift === DRIFT_MAX)) return false;
  if (s.ending === 'exit' && s.step !== STEP_COUNT) return false;
  if (s.ending === 'swap' && s.step !== 0) return false;
  return true;
}

/**
 * Builds the Game_State for a demo jump by replaying valid actions through
 * `step`. `assistMode` is carried onto the result so a jump keeps the player's
 * setting (the replay itself needs timeouts, which Assist_Mode rejects).
 * Returns an error result, never a partial state, if a step is rejected, the
 * expected moment is not reached or an invariant fails.
 */
export function buildDemoState(target: DemoTarget, seed: number, now: number, assistMode = false): DemoResult {
  const r = build(target, seed >>> 0, now);
  if (!r) return { ok: false, reason: `Could not build the "${target}" moment.` };
  const state: GameState = { ...r.state, assistMode };
  if (!isValidDemoState(state)) return { ok: false, reason: `The "${target}" moment broke a rule.` };
  return { ok: true, state, events: r.events };
}