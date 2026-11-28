import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 11: Ghost_Influence is monotonic and rises only on a followed Bad_Hint
// **Validates: Requirements 17.12, 11.4, 11.5, 11.6**

type Op = 'true' | 'decoy' | 'wrong' | 'timeout';
const opArb = fc.constantFrom<Op>('true', 'decoy', 'wrong', 'timeout');

function run(s: GameState, a: Action): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`unexpected rejection: ${r.reason}`);
  return r.state;
}

describe('Property 11: Ghost_Influence is monotonic and rises only on a followed Bad_Hint', () => {
  it('never decreases; increases only when the answer matched a pending bad hint; Alone path never raises it', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.boolean(),
        fc.array(fc.tuple(opArb, fc.boolean()), { minLength: 1, maxLength: 80 }),
        (seed, stake, path, assist, ops) => {
          let s = run(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
          s = run(s, { type: 'choosePath', path, at: 0 });
          if (path === 'alone') s = run(s, { type: 'confirmAlone', confirmed: true, at: 0 });
          expect(s.ghostInfluence).toBe(0);

          for (const [op, acceptHelp] of ops) {
            if (s.ending !== null) break;
            if (s.helpOfferPending) {
              const before = s.ghostInfluence;
              s = run(s, { type: 'acceptHelpOffer', accepted: acceptHelp, at: 0 });
              expect(s.ghostInfluence).toBe(before);
            }
            const r = currentRiddle(s);
            if (!r) break;

            const before = s.ghostInfluence;
            const hint = s.pendingHint;
            const wasAlone = s.path === 'alone';
            if (wasAlone) expect(hint).toBeNull();

            let classification: 'true' | 'decoy' | 'wrong';
            if (op === 'timeout' && !s.assistMode) {
              s = run(s, { type: 'timeout', elapsedMs: 60000, at: 0 });
              classification = 'wrong';
            } else {
              const text =
                op === 'true'
                  ? r.trueAnswer.canonical
                  : op === 'decoy'
                    ? r.decoyAnswer.canonical
                    : 'zzzz';
              classification = op === 'true' || op === 'decoy' ? op : 'wrong';
              s = run(s, { type: 'submitAnswer', text, elapsedMs: 0, at: 0 });
            }

            const after = s.ghostInfluence;
            expect(after).toBeGreaterThanOrEqual(before);
            const followedBad =
              hint !== null && hint.kind === 'bad' && classification === hint.targetAnswer;
            if (after > before) expect(followedBad).toBe(true);
            if (!followedBad) expect(after).toBe(before);
            if (followedBad) expect(after).toBeGreaterThan(before);
            if (wasAlone) expect(after).toBe(0);
          }
        },
      ),
    );
  });
});
