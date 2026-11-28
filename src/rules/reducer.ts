// The single reducer: step(state, action) -> StepResult. Pure: no DOM, timers,
// audio, or wall-clock reads. Time enters only as `action.at` / `elapsedMs`.

import { RIDDLES } from '../data/riddles';
import {
  BAD_HINT_SHARE,
  DRIFT_MAX,
  GHOST_INFLUENCE_CAP,
  GHOST_INFLUENCE_STEP,
  HARD_RIDDLE_STEP_VALUE,
  MAX_HELP_OFFERS,
  NORMAL_STEP_VALUE,
  STAKE_MAX,
  STAKE_MIN,
  START_STEP,
  STEP_COUNT,
  TRUE_ANSWER_DRIFT_RELIEF,
} from './constants';
import { classifyAnswer, normalize } from './normalize';
import { buildRiddleQueue, ensureRiddleAvailable } from './riddleQueue';
import { nextRandom, seedToState } from './rng';
import type {
  Action,
  AnswerClass,
  DriftLevel,
  GameEvent,
  GameState,
  PathKind,
  PendingHint,
  RejectReason,
  Riddle,
  StepResult,
} from './types';

export type { Action, GameEvent, StepResult } from './types';

const reject = (reason: RejectReason): StepResult => ({ ok: false, reason });
const accept = (state: GameState, events: GameEvent[] = []): StepResult => ({
  ok: true,
  state,
  events,
});

/** Fresh state before the Stake is picked. Resets everything. */
export function newGame(seed: number, assistMode = false): GameState {
  const rngState = seedToState(seed);
  return {
    phase: 'stakePick',
    rngState,
    stake: null,
    path: null,
    step: START_STEP,
    drift: 0,
    ghostInfluence: 0,
    helpOffersMade: 0,
    helpOfferPending: false,
    gateWarningGiven: false,
    riddleQueue: buildRiddleQueue(rngState, 0),
    currentRiddleIndex: 0,
    turn: 0,
    driftSide: null,
    nextDriftSide: 'up',
    pendingHint: null,
    assistMode,
    ending: null,
  };
}

const RIDDLE_BY_ID: ReadonlyMap<string, Riddle> = new Map(RIDDLES.map((r) => [r.id, r]));

/** The Riddle being asked in `state`, or undefined before the first turn. */
export function currentRiddle(state: GameState): Riddle | undefined {
  const id = state.riddleQueue.order[state.currentRiddleIndex];
  return id === undefined ? undefined : RIDDLE_BY_ID.get(id);
}

/**
 * Turn setup: serve the riddle at the cursor (reshuffling if exhausted) and,
 * on the Guide_Path, draw a Hint. The Step_Value is fixed by the riddle (no draw).
 */
function prepareTurn(state: GameState): { state: GameState; riddleId: string } {
  const ensured = ensureRiddleAvailable(
    state.riddleQueue,
    state.rngState,
    state.stake ?? 0,
  );
  let queue = ensured.queue;
  let rng = ensured.rngState;
  const index = queue.cursor;
  const riddleId = queue.order[index];
  queue = { ...queue, cursor: index + 1 };

  let pendingHint: PendingHint | null = null;
  if (state.path === 'guide') {
    const h = nextRandom(rng);
    rng = h.state;
    pendingHint =
      h.value < BAD_HINT_SHARE
        ? { kind: 'bad', targetAnswer: 'decoy' }
        : { kind: 'good', targetAnswer: 'true' };
  }

  return {
    riddleId,
    state: {
      ...state,
      rngState: rng,
      riddleQueue: queue,
      currentRiddleIndex: index,
      pendingHint,
    },
  };
}

function startPlaying(state: GameState, path: PathKind): StepResult {
  const base: GameState = { ...state, phase: 'playing', path };
  const { state: next, riddleId } = prepareTurn(base);
  return accept(next, [
    { type: 'pathChosen', path },
    { type: 'riddleAdvanced', riddleId, hint: next.pendingHint },
  ]);
}

/** True when the Riddle being asked is a Hard_Riddle. */
function isHardRiddle(state: GameState): boolean {
  return state.riddleQueue.hardPositions.has(state.currentRiddleIndex);
}

/** Step_Value of the current Riddle: 3 for a Hard_Riddle, otherwise 1. No random draw. */
export function stepValue(state: GameState): 1 | 3 {
  return isHardRiddle(state) ? HARD_RIDDLE_STEP_VALUE : NORMAL_STEP_VALUE;
}

function ended(state: GameState): GameState {
  return { ...state, phase: 'ended', pendingHint: null };
}

function resolveAnswer(
  state: GameState,
  classification: AnswerClass,
): StepResult {
  const events: GameEvent[] = [];
  const hard = isHardRiddle(state);
  const value = stepValue(state);
  const from = state.step;
  let s: GameState = state;

  // 3. Followed_Hint check: only a followed Bad_Hint raises Ghost_Influence.
  const hint = state.pendingHint;
  if (
    hint !== null &&
    hint.kind === 'bad' &&
    classification === hint.targetAnswer
  ) {
    const raised = Math.min(
      s.ghostInfluence + GHOST_INFLUENCE_STEP,
      Math.max(s.ghostInfluence, GHOST_INFLUENCE_CAP),
    );
    if (raised !== s.ghostInfluence) {
      events.push({ type: 'ghostInfluenceChanged', from: s.ghostInfluence, to: raised });
      s = { ...s, ghostInfluence: raised };
    }
  }

  // 4. Movement / Drift / Gate_Light.
  let newStep = s.step;
  let drift: number = s.drift;
  if (classification === 'true') {
    newStep += value;
    drift -= Math.min(drift, TRUE_ANSWER_DRIFT_RELIEF);
  } else if (classification === 'decoy') {
    newStep -= value;
  } else {
    drift = Math.min(drift + 1, DRIFT_MAX);
  }
  if (drift !== s.drift) {
    events.push({ type: 'driftChanged', from: s.drift, to: drift });
  }
  // Drift_Side: set when an Off_Path_Episode starts, fixed while Drift > 0, null at 0.
  let { driftSide, nextDriftSide } = s;
  if (drift === 0) {
    driftSide = null;
  } else if (s.drift === 0) {
    driftSide = nextDriftSide;
    nextDriftSide = nextDriftSide === 'up' ? 'down' : 'up';
  }
  s = { ...s, drift: drift as DriftLevel, driftSide, nextDriftSide, turn: state.turn + 1 };

  const finish = (state2: GameState, kind: 'exit' | 'swap' | 'pulled'): StepResult => {
    const clamped = Math.max(0, Math.min(STEP_COUNT, state2.step));
    events.unshift({ type: 'answerResolved', classification, from, to: clamped, hard });
    events.push({ type: 'endingReached', kind });
    return accept(ended({ ...state2, step: clamped, ending: kind }), events);
  };

  // 5. Pulled_Ending has priority over everything else this turn.
  if (s.drift >= DRIFT_MAX) {
    return finish({ ...s, step: Math.max(0, Math.min(STEP_COUNT, newStep)) }, 'pulled');
  }

  // 6. The Gate rule: First_Riddle (turn 0) warns; any later Riddle ends in Swap.
  if (classification === 'decoy' && newStep <= 0) {
    if (state.turn !== 0) return finish({ ...s, step: 0 }, 'swap');
    newStep = START_STEP;
    s = { ...s, gateWarningGiven: true };
    events.push({ type: 'gateWarningGiven' });
  }

  // 7. Exit_Ending.
  if (newStep >= STEP_COUNT) return finish({ ...s, step: STEP_COUNT }, 'exit');

  // 8. Clamp defensively.
  s = { ...s, step: Math.max(0, Math.min(STEP_COUNT, newStep)) };
  events.unshift({ type: 'answerResolved', classification, from, to: s.step, hard });

  // Alone path: a Wrong_Answer or timeout triggers a Help_Offer (max 2).
  if (
    classification === 'wrong' &&
    s.path === 'alone' &&
    s.helpOffersMade < MAX_HELP_OFFERS
  ) {
    s = { ...s, helpOffersMade: s.helpOffersMade + 1, helpOfferPending: true };
    events.push({ type: 'helpOffered', count: s.helpOffersMade });
  }

  // 9. Advance to the next riddle.
  const next = prepareTurn(s);
  events.push({ type: 'riddleAdvanced', riddleId: next.riddleId, hint: next.state.pendingHint });
  return accept(next.state, events);
}

export function step(state: GameState, action: Action): StepResult {
  if (action.type === 'newGame') {
    return accept(newGame(action.seed, action.assistMode ?? state.assistMode));
  }
  // 1. Reject every action after an ending.
  if (state.ending !== null || state.phase === 'ended') return reject('gameEnded');

  switch (action.type) {
    case 'tick':
      return accept(state);

    case 'pickStake': {
      if (state.phase !== 'stakePick') return reject('wrongPhase');
      const v = action.value;
      if (!Number.isInteger(v) || v < STAKE_MIN || v > STAKE_MAX) {
        return reject('invalidStake');
      }
      const r = nextRandom(state.rngState);
      const queue = buildRiddleQueue(Math.floor(r.value * 2 ** 32), v);
      return accept(
        { ...state, phase: 'pathChoice', stake: v, rngState: r.state, riddleQueue: queue },
        [{ type: 'stakePicked', stake: v }],
      );
    }

    case 'choosePath': {
      if (state.phase !== 'pathChoice') return reject('wrongPhase');
      if (action.path === 'guide') return startPlaying(state, 'guide');
      if (action.path === 'alone') return accept({ ...state, phase: 'confirmAlone' });
      return reject('invalidAction');
    }

    case 'confirmAlone': {
      if (state.phase !== 'confirmAlone') return reject('wrongPhase');
      if (action.confirmed) return startPlaying(state, 'alone');
      return accept({ ...state, phase: 'pathChoice' });
    }

    case 'acceptHelpOffer': {
      if (state.phase !== 'playing' || !state.helpOfferPending) return reject('wrongPhase');
      const events: GameEvent[] = [
        { type: 'helpOfferResolved', accepted: action.accepted },
      ];
      if (!action.accepted) {
        return accept({ ...state, helpOfferPending: false }, events);
      }
      // Switch to the Guide_Path and draw a Hint for the riddle now showing.
      const h = nextRandom(state.rngState);
      const pendingHint: PendingHint =
        h.value < BAD_HINT_SHARE
          ? { kind: 'bad', targetAnswer: 'decoy' }
          : { kind: 'good', targetAnswer: 'true' };
      return accept(
        {
          ...state,
          path: 'guide',
          helpOfferPending: false,
          rngState: h.state,
          pendingHint,
        },
        events,
      );
    }

    case 'submitAnswer':
    case 'timeout': {
      if (state.phase !== 'playing' || state.helpOfferPending) return reject('wrongPhase');
      const riddle = currentRiddle(state);
      if (!riddle) return reject('invalidAction');
      if (action.type === 'timeout') {
        if (state.assistMode) return reject('timeoutInAssistMode');
        return resolveAnswer(state, 'wrong');
      }
      const normalized = normalize(action.text);
      if (normalized === '') return reject('emptyAnswer');
      return resolveAnswer(state, classifyAnswer(riddle, normalized));
    }
  }
}
