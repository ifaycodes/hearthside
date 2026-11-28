import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { RIDDLES } from '../../src/data/riddles';
import { currentRiddle, newGame, step } from '../../src/rules';
import { buildRiddleQueue, ensureRiddleAvailable } from '../../src/rules/riddleQueue';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 13: Hints and taunts never modify Riddle content
// **Validates: Requirements 17.14, 11.7, 12.6, 16.3**

type Op = 'true' | 'decoy' | 'wrong' | 'timeout' | 'accept' | 'decline' | 'tick';

const opArb = fc.constantFrom<Op>(
  'true',
  'decoy',
  'wrong',
  'timeout',
  'accept',
  'decline',
  'tick',
);

describe('Property 13: Hints and taunts never modify Riddle content', () => {
  it('bank is deep-equal before/after any action sequence; queue order only changes by append', () => {
    const bankBefore = structuredClone(RIDDLES);

    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.boolean(),
        fc.array(opArb, { minLength: 1, maxLength: 120 }),
        (seed, stake, path, assist, ops) => {
          const run = (s: GameState, a: Action): GameState => {
            const r = step(s, a);
            if (!r.ok) throw new Error(`unexpected rejection: ${r.reason}`);
            return r.state;
          };

          let s = run(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
          s = run(s, { type: 'choosePath', path, at: 0 });
          if (path === 'alone') s = run(s, { type: 'confirmAlone', confirmed: true, at: 0 });

          const initialOrder = s.riddleQueue.order.slice();
          let prevOrder = initialOrder;

          for (const op of ops) {
            if (s.ending !== null) break;
            let a: Action;
            if (s.helpOfferPending) {
              a = { type: 'acceptHelpOffer', accepted: op === 'accept', at: 0 };
            } else {
              const r = currentRiddle(s)!;
              if (op === 'timeout' && !s.assistMode) {
                a = { type: 'timeout', elapsedMs: 60000, at: 0 };
              } else if (op === 'tick') {
                a = { type: 'tick', at: 0 };
              } else {
                const text =
                  op === 'true'
                    ? r.trueAnswer.canonical
                    : op === 'decoy'
                      ? r.decoyAnswer.canonical
                      : 'zzzz';
                a = { type: 'submitAnswer', text, elapsedMs: 0, at: 0 };
              }
            }
            const before = s.riddleQueue.order;
            s = run(s, a);

            // Order is only ever extended: previous order stays a prefix.
            const order = s.riddleQueue.order;
            expect(order.length).toBeGreaterThanOrEqual(before.length);
            expect(order.slice(0, before.length)).toEqual(before);
            if (order.length > before.length) {
              expect(s.riddleQueue.reshuffleCount).toBeGreaterThan(0);
            }
            prevOrder = order;
          }

          expect(prevOrder.slice(0, initialOrder.length)).toEqual(initialOrder);
          // Riddle content (text, answers, hints) at each queue id is unchanged.
          expect(RIDDLES).toEqual(bankBefore);
        },
      ),
    );
    expect(RIDDLES).toEqual(bankBefore);
  });

  it('reshuffle only appends to the queue and leaves the bank untouched', () => {
    const bankBefore = structuredClone(RIDDLES);
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 0x7fffffff }),
        (seed, stake, rng) => {
          const q = buildRiddleQueue(seed, stake);
          const exhausted = { ...q, cursor: q.order.length };
          const before = exhausted.order.slice();
          const out = ensureRiddleAvailable(exhausted, rng, stake);
          expect(out.queue.order.slice(0, before.length)).toEqual(before);
          expect(out.queue.order.length).toBeGreaterThan(before.length);
          expect(exhausted.order).toEqual(before);
          expect(RIDDLES).toEqual(bankBefore);
        },
      ),
    );
  });
});
