import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step, stepValue } from '../../src/rules';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 5: Decoy_Answer effect
// **Validates: Requirements 17.5, 8.4**

type Move = 'true' | 'decoy' | 'wrong';

function apply(s: GameState, a: Action): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

function answerAction(s: GameState, move: Move): Action {
  const riddle = currentRiddle(s)!;
  const text =
    move === 'true' ? riddle.trueAnswer.canonical : move === 'decoy' ? riddle.decoyAnswer.canonical : 'zzzz';
  return { type: 'submitAnswer', text, elapsedMs: 0, at: 0 };
}

/** Plays a random prefix; returns a state with an active riddle, or null if the game ended early. */
function reach(seed: number, stake: number, path: 'guide' | 'alone', assist: boolean, moves: Move[]): GameState | null {
  let s = apply(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
  s = apply(s, { type: 'choosePath', path, at: 0 });
  if (path === 'alone') s = apply(s, { type: 'confirmAlone', confirmed: true, at: 0 });
  for (const m of moves) {
    if (s.ending !== null) return null;
    if (s.helpOfferPending) s = apply(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
    s = apply(s, answerAction(s, m));
  }
  if (s.ending !== null) return null;
  if (s.helpOfferPending) s = apply(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
  return s.phase === 'playing' && currentRiddle(s) !== null ? s : null;
}

describe('Property 5: Decoy_Answer effect', () => {
  it('a decoy moves back by the Step_Value and leaves drift, help offers and other fields unchanged', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide', 'alone') as fc.Arbitrary<'guide' | 'alone'>,
        fc.boolean(),
        fc.array(fc.constantFrom<Move>('true', 'decoy', 'wrong'), { maxLength: 25 }),
        (seed, stake, path, assist, moves) => {
          const pre = reach(seed, stake, path, assist, moves);
          fc.pre(pre !== null);
          const before = pre as GameState;
          const sv = stepValue(before);
          const hint = before.pendingHint;

          const after = apply(before, answerAction(before, 'decoy'));

          // Drift (and therefore Gate_Light and Hands sway) unchanged.
          expect(after.drift).toBe(before.drift);
          expect(after.assistMode).toBe(before.assistMode);
          expect(after.path).toBe(before.path);
          expect(after.stake).toBe(before.stake);
          expect(after.helpOffersMade).toBe(before.helpOffersMade);
          expect(after.helpOfferPending).toBe(before.helpOfferPending);

          // Ghost_Influence only rises when a bad hint was followed (Req 8.x follow rule).
          if (hint !== null && hint.kind === 'bad' && hint.targetAnswer === 'decoy') {
            expect(after.ghostInfluence).toBeGreaterThanOrEqual(before.ghostInfluence);
            expect(after.ghostInfluence).toBeLessThanOrEqual(before.ghostInfluence + 1);
          } else {
            expect(after.ghostInfluence).toBe(before.ghostInfluence);
          }

          // Step: moves back by the same fixed Step_Value; the Gate rule applies at step <= 0.
          const target = before.step - sv;
          expect(after.turn).toBe(before.turn + 1);
          if (target > 0) {
            expect(after.step).toBe(target);
            expect(after.gateWarningGiven).toBe(before.gateWarningGiven);
            expect(after.ending).toBeNull();
          } else if (before.turn === 0) {
            // First_Riddle: Keeper warns, Player returns to step 1, no ending.
            expect(after.step).toBe(1);
            expect(after.gateWarningGiven).toBe(true);
            expect(after.ending).toBeNull();
          } else {
            // Any later Riddle: Swap_Ending, no Gate_Warning recorded.
            expect(after.ending).toBe('swap');
            expect(after.step).toBe(0);
            expect(after.gateWarningGiven).toBe(before.gateWarningGiven);
          }
        },
      ),
    );
  });
});
