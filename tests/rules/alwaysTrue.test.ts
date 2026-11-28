import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { GameState } from '../../src/rules';

// Feature: horror-game, Property 16: Always-True_Answer strategy reaches Exit_Ending
// **Validates: Requirements 17.17, 16.1, 16.2, 16.4**

function ok(s: GameState, a: Parameters<typeof step>[1]): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

describe('Property 16: Always-True_Answer strategy reaches Exit_Ending', () => {
  it('always answering the true answer ends in exit on both paths, Assist on/off', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.boolean(),
        (seed, stake, path, assist) => {
          let s = ok(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
          s = ok(s, { type: 'choosePath', path, at: 0 });
          if (path === 'alone') s = ok(s, { type: 'confirmAlone', confirmed: true, at: 0 });

          // Each true answer advances >= 1 step, so 13 turns is an upper bound.
          let turns = 0;
          while (s.ending === null && turns < 13) {
            const r = currentRiddle(s);
            expect(r).toBeDefined();
            // Hints are ignored; no help offer can arise from true answers.
            expect(s.helpOfferPending).toBe(false);
            s = ok(s, {
              type: 'submitAnswer',
              text: r!.trueAnswer.canonical,
              elapsedMs: 0,
              at: turns,
            });
            turns++;
            expect(s.drift).toBe(0);
          }
          expect(s.ending).toBe('exit');
          expect(s.step).toBe(13);
        },
      ),
    );
  });
});
