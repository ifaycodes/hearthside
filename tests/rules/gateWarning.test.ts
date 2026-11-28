import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step, stepValue } from '../../src/rules';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 9: The Gate rule
// **Validates: Requirements 17.9, 10.1, 10.4**

type Move = 'true' | 'decoy' | 'wrong';

function answerAction(s: GameState, move: Move): Action {
  const riddle = currentRiddle(s)!;
  const text =
    move === 'true' ? riddle.trueAnswer.canonical : move === 'decoy' ? riddle.decoyAnswer.canonical : 'zzzz';
  return { type: 'submitAnswer', text, elapsedMs: 0, at: 0 };
}

function apply(s: GameState, a: Action) {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r;
}

function start(seed: number, stake: number, path: 'guide' | 'alone', assist: boolean): GameState {
  let s = apply(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 }).state;
  s = apply(s, { type: 'choosePath', path, at: 0 }).state;
  if (path === 'alone') s = apply(s, { type: 'confirmAlone', confirmed: true, at: 0 }).state;
  return s;
}

describe('Property 9: The Gate rule', () => {
  it('a qualifying decoy warns and returns to step 1 on the First_Riddle, and ends in swap on any later Riddle', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide', 'alone') as fc.Arbitrary<'guide' | 'alone'>,
        fc.boolean(),
        fc.array(fc.constantFrom<Move>('true', 'decoy', 'decoy', 'wrong'), { minLength: 1, maxLength: 40 }),
        (seed, stake, path, assist, moves) => {
          let s = start(seed, stake, path, assist);

          for (const m of moves) {
            if (s.ending !== null) break;
            if (s.helpOfferPending) s = apply(s, { type: 'acceptHelpOffer', accepted: false, at: 0 }).state;

            const before = s;
            const qualifies = m === 'decoy' && before.step - stepValue(before) <= 0;
            const r = apply(before, answerAction(before, m));
            s = r.state;
            const warned = r.events.some((e) => e.type === 'gateWarningGiven');

            if (!qualifies) {
              expect(warned).toBe(false);
              expect(s.gateWarningGiven).toBe(before.gateWarningGiven);
              expect(s.ending === 'swap').toBe(false);
              continue;
            }
            // A decoy never changes Drift, so the Pulled_Ending cannot preempt it.
            if (before.turn === 0) {
              expect(warned).toBe(true);
              expect(s.gateWarningGiven).toBe(true);
              expect(s.step).toBe(1);
              expect(s.ending).toBeNull();
            } else {
              expect(warned).toBe(false);
              expect(s.ending).toBe('swap');
            }
          }
        },
      ),
    );
  });

  it('decoy-only play: warning on the First_Riddle, then swap on the very next decoy', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide', 'alone') as fc.Arbitrary<'guide' | 'alone'>,
        (seed, stake, path) => {
          const s = start(seed, stake, path, false);

          const first = apply(s, answerAction(s, 'decoy'));
          expect(first.state.step).toBe(1);
          expect(first.state.gateWarningGiven).toBe(true);
          expect(first.state.ending).toBeNull();
          expect(first.events.some((e) => e.type === 'gateWarningGiven')).toBe(true);

          const next = first.state.helpOfferPending
            ? apply(first.state, { type: 'acceptHelpOffer', accepted: false, at: 0 }).state
            : first.state;
          const second = apply(next, answerAction(next, 'decoy'));
          expect(second.state.ending).toBe('swap');
          expect(second.events.some((e) => e.type === 'gateWarningGiven')).toBe(false);
        },
      ),
    );
  });
});
