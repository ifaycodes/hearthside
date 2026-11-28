import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { RIDDLES } from '../../src/data/riddles';
import { buildRiddleQueue, ensureRiddleAvailable } from '../../src/rules/riddleQueue';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 19: Riddle_Queue never runs out
// **Validates: Requirements 5.1, 8.1, 8.2**

const HARD_IDS = new Set(RIDDLES.filter((r) => r.difficulty === 'hard').map((r) => r.id));

function ok(s: GameState, a: Action): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

describe('Property 19: Riddle_Queue never runs out', () => {
  it('ensureRiddleAvailable with cursor at the end appends a slice with exactly stake hard riddles', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 0x7fffffff }),
        (seed, stake, rngState) => {
          const q0 = buildRiddleQueue(seed, stake);
          const atEnd = { ...q0, cursor: q0.order.length };
          const { queue } = ensureRiddleAvailable(atEnd, rngState, stake);
          expect(queue.order[queue.cursor]).toBeDefined();
          expect(queue.order.slice(0, q0.order.length)).toEqual(q0.order);
          const added = queue.order.slice(q0.order.length);
          expect(added.length).toBeGreaterThan(0);
          expect(added.filter((id) => HARD_IDS.has(id)).length).toBe(stake);
        },
      ),
      { numRuns: 50 },
    );
  });

  it('a riddle is always available during adversarial decoy/true sequences', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom<'guide' | 'alone'>('guide', 'alone'),
        fc.array(fc.constantFrom('decoy', 'decoy', 'true'), { minLength: 1, maxLength: 60 }),
        (seed, stake, path, intents) => {
          let s = ok(newGame(seed), { type: 'pickStake', value: stake, at: 0 });
          s = ok(s, { type: 'choosePath', path, at: 0 });
          if (s.phase === 'confirmAlone') {
            s = ok(s, { type: 'confirmAlone', confirmed: true, at: 0 });
          }
          for (let i = 0; i < intents.length && s.ending === null; i++) {
            if (s.helpOfferPending) s = ok(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
            const r = currentRiddle(s);
            expect(r).toBeDefined();
            const text = intents[i] === 'decoy' ? r!.decoyAnswer.canonical : r!.trueAnswer.canonical;
            s = ok(s, { type: 'submitAnswer', text, elapsedMs: 0, at: i });
            if (s.ending === null) {
              expect(currentRiddle(s)).toBeDefined();
              expect(s.currentRiddleIndex).toBeLessThan(s.riddleQueue.order.length);
            }
          }
        },
      ),
      { numRuns: 50 },
    );
  });
});
