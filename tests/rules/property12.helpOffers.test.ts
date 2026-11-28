import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { Action, GameState } from '../../src/rules';
import { MAX_HELP_OFFERS } from '../../src/rules/constants';

// Feature: horror-game, Property 12: Help_Offers never exceed MAX_HELP_OFFERS
// **Validates: Requirements 17.13, 12.3, 12.7**

type Op = 'true' | 'decoy' | 'wrong' | 'timeout' | 'accept' | 'decline' | 'tick';

const opArb = fc.constantFrom<Op>(
  'true',
  'true',
  'decoy',
  'wrong',
  'wrong',
  'wrong',
  'timeout',
  'accept',
  'decline',
  'tick',
);

function must(s: GameState, a: Action) {
  const r = step(s, a);
  if (!r.ok) throw new Error(`unexpected rejection: ${r.reason}`);
  return r;
}

function toAlone(seed: number, stake: number, assist: boolean): GameState {
  let s = must(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 }).state;
  s = must(s, { type: 'choosePath', path: 'alone', at: 0 }).state;
  return must(s, { type: 'confirmAlone', confirmed: true, at: 0 }).state;
}

describe('Property 12: Help_Offers never exceed MAX_HELP_OFFERS', () => {
  it('helpOffersMade never exceeds MAX_HELP_OFFERS, equals the helpOffered events emitted, and no offer follows the cap', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.boolean(),
        fc.array(opArb, { minLength: 1, maxLength: 150 }),
        (seed, stake, assist, ops) => {
          let s = toAlone(seed, stake, assist);
          let offerEvents = 0;
          let declinedOrAccepted = 0;

          for (const op of ops) {
            if (s.ending !== null) break;
            const before = s;
            let action: Action;
            if (op === 'accept' || op === 'decline') {
              action = { type: 'acceptHelpOffer', accepted: op === 'accept', at: 0 };
            } else if (op === 'tick') {
              action = { type: 'tick', at: 0 };
            } else if (op === 'timeout') {
              action = { type: 'timeout', elapsedMs: 60000, at: 0 };
            } else {
              const r = currentRiddle(s)!;
              const text =
                op === 'true'
                  ? r.trueAnswer.canonical
                  : op === 'decoy'
                    ? r.decoyAnswer.canonical
                    : 'zzzz';
              action = { type: 'submitAnswer', text, elapsedMs: 0, at: 0 };
            }

            const res = step(s, action);
            if (!res.ok) {
              // A rejected action leaves the state untouched.
              expect(s).toBe(before);
              continue;
            }
            s = res.state;

            const offered = res.events.filter((e) => e.type === 'helpOffered');
            const resolved = res.events.filter((e) => e.type === 'helpOfferResolved');
            expect(offered.length).toBeLessThanOrEqual(1);
            offerEvents += offered.length;
            declinedOrAccepted += resolved.length;

            for (const e of offered) {
              if (e.type !== 'helpOffered') continue;
              // Offer is counted when made, and only while under the cap.
              expect(before.helpOffersMade).toBeLessThan(MAX_HELP_OFFERS);
              expect(e.count).toBe(before.helpOffersMade + 1);
              expect(s.helpOffersMade).toBe(e.count);
              expect(s.helpOfferPending).toBe(true);
            }
            // Accepting or declining never changes the count.
            if (resolved.length > 0) {
              expect(s.helpOffersMade).toBe(before.helpOffersMade);
              expect(s.helpOfferPending).toBe(false);
            }
            // Once at the cap, no further offer is emitted.
            if (before.helpOffersMade >= MAX_HELP_OFFERS) {
              expect(offered).toHaveLength(0);
              expect(s.helpOffersMade).toBe(before.helpOffersMade);
            }

            expect(s.helpOffersMade).toBeLessThanOrEqual(MAX_HELP_OFFERS);
            expect(s.helpOffersMade).toBe(offerEvents);
            expect(declinedOrAccepted).toBeLessThanOrEqual(offerEvents);
          }
        },
      ),
    );
  });
});
