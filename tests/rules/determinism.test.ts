import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { Action, GameState, StepResult } from '../../src/rules';

// Feature: horror-game, Property 17: Determinism
// **Validates: Requirements 17.18, 17.1**

const seedArb = fc.integer({ min: 0, max: 0x7fffffff });

// Arbitrary actions, including ones that are invalid for the current phase.
const actionArb: fc.Arbitrary<Action> = fc.oneof(
  fc.record({
    type: fc.constant('pickStake' as const),
    value: fc.integer({ min: -1, max: 7 }),
    at: fc.nat(100000),
  }),
  fc.record({
    type: fc.constant('choosePath' as const),
    path: fc.constantFrom('guide' as const, 'alone' as const),
    at: fc.nat(100000),
  }),
  fc.record({
    type: fc.constant('confirmAlone' as const),
    confirmed: fc.boolean(),
    at: fc.nat(100000),
  }),
  fc.record({
    type: fc.constant('acceptHelpOffer' as const),
    accepted: fc.boolean(),
    at: fc.nat(100000),
  }),
  fc.record({
    type: fc.constant('submitAnswer' as const),
    text: fc.string({ maxLength: 12 }),
    elapsedMs: fc.integer({ min: 0, max: 70000 }),
    at: fc.nat(100000),
  }),
  fc.record({
    type: fc.constant('timeout' as const),
    elapsedMs: fc.integer({ min: 0, max: 70000 }),
    at: fc.nat(100000),
  }),
  fc.record({ type: fc.constant('tick' as const), at: fc.nat(100000) }),
);

// Build a state somewhere mid-game from a seed and a driven sequence, so
// single-step checks cover playing-phase states with real Sets and queues.
type Op = 'true' | 'decoy' | 'wrong' | 'timeout' | 'accept' | 'decline' | 'tick';
const opArb = fc.constantFrom<Op>('true', 'decoy', 'wrong', 'timeout', 'accept', 'decline', 'tick');

function must(r: StepResult): GameState {
  if (!r.ok) throw new Error(`unexpected rejection: ${r.reason}`);
  return r.state;
}

function drive(
  seed: number,
  assist: boolean,
  stake: number,
  path: 'guide' | 'alone',
  ops: Op[],
): GameState {
  let s = must(step(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 }));
  s = must(step(s, { type: 'choosePath', path, at: 0 }));
  if (path === 'alone') s = must(step(s, { type: 'confirmAlone', confirmed: true, at: 0 }));
  for (const op of ops) {
    if (s.ending !== null) break;
    let a: Action;
    if (s.helpOfferPending) {
      a = { type: 'acceptHelpOffer', accepted: op === 'accept', at: 0 };
    } else {
      const r = currentRiddle(s)!;
      if (op === 'timeout' && !s.assistMode) a = { type: 'timeout', elapsedMs: 60000, at: 0 };
      else if (op === 'tick') a = { type: 'tick', at: 0 };
      else {
        const text =
          op === 'true' ? r.trueAnswer.canonical : op === 'decoy' ? r.decoyAnswer.canonical : 'zzzz';
        a = { type: 'submitAnswer', text, elapsedMs: 0, at: 0 };
      }
    }
    s = must(step(s, a));
  }
  return s;
}

function runAll(seed: number, assist: boolean, actions: Action[]): StepResult[] {
  let s = newGame(seed, assist);
  const out: StepResult[] = [];
  for (const a of actions) {
    const r = step(s, a);
    out.push(r);
    if (r.ok) s = r.state;
  }
  return out;
}

describe('Property 17: Determinism', () => {
  it('equal (state, action) gives deep-equal results and does not mutate the input', () => {
    fc.assert(
      fc.property(
        seedArb,
        fc.boolean(),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.array(opArb, { maxLength: 60 }),
        actionArb,
        (seed, assist, stake, path, ops, action) => {
          const s1 = drive(seed, assist, stake, path, ops);
          const s2 = drive(seed, assist, stake, path, ops);
          expect(s2).toEqual(s1);

          const snapshot = structuredClone(s1);
          const r1 = step(s1, action);
          const r2 = step(s2, action);
          expect(r2).toEqual(r1);
          expect(s1).toEqual(snapshot);
          expect(s2).toEqual(snapshot);
        },
      ),
    );
  });

  it('replaying a whole random action sequence from the same seed gives identical results', () => {
    fc.assert(
      fc.property(
        seedArb,
        fc.boolean(),
        fc.array(actionArb, { maxLength: 80 }),
        (seed, assist, actions) => {
          expect(runAll(seed, assist, actions)).toEqual(runAll(seed, assist, actions));
        },
      ),
    );
  });

  it('a driven full playthrough from the same seed replays identically, event lists included', () => {
    fc.assert(
      fc.property(
        seedArb,
        fc.boolean(),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.array(opArb, { minLength: 1, maxLength: 150 }),
        (seed, assist, stake, path, ops) => {
          const play = (): StepResult[] => {
            const log: StepResult[] = [];
            let s = newGame(seed, assist);
            const apply = (a: Action) => {
              const r = step(s, a);
              log.push(r);
              if (r.ok) s = r.state;
            };
            apply({ type: 'pickStake', value: stake, at: 0 });
            apply({ type: 'choosePath', path, at: 0 });
            if (path === 'alone') apply({ type: 'confirmAlone', confirmed: true, at: 0 });
            for (const op of ops) {
              if (s.ending !== null) break;
              if (s.helpOfferPending) {
                apply({ type: 'acceptHelpOffer', accepted: op === 'accept', at: 0 });
                continue;
              }
              const r = currentRiddle(s)!;
              if (op === 'timeout' && !s.assistMode) {
                apply({ type: 'timeout', elapsedMs: 60000, at: 0 });
              } else if (op === 'tick') {
                apply({ type: 'tick', at: 0 });
              } else {
                const text =
                  op === 'true'
                    ? r.trueAnswer.canonical
                    : op === 'decoy'
                      ? r.decoyAnswer.canonical
                      : 'zzzz';
                apply({ type: 'submitAnswer', text, elapsedMs: 0, at: 0 });
              }
            }
            return log;
          };
          expect(play()).toEqual(play());
        },
      ),
    );
  });
});
