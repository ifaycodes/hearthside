import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 2: Drift stays in range and reaching 3 ends the game
// **Validates: Requirements 17.3, 9.5, 9.6**

type Choice =
  | { k: 'true' }
  | { k: 'decoy' }
  | { k: 'wrong'; text: string }
  | { k: 'timeout' }
  | { k: 'accept'; accepted: boolean }
  | { k: 'confirm'; confirmed: boolean }
  | { k: 'tick' }
  | { k: 'junkStake'; value: number };

const choiceArb: fc.Arbitrary<Choice> = fc.oneof(
  { weight: 3, arbitrary: fc.constant<Choice>({ k: 'true' }) },
  { weight: 3, arbitrary: fc.constant<Choice>({ k: 'decoy' }) },
  { weight: 4, arbitrary: fc.string({ maxLength: 12 }).map<Choice>((text) => ({ k: 'wrong', text })) },
  { weight: 3, arbitrary: fc.constant<Choice>({ k: 'timeout' }) },
  { weight: 2, arbitrary: fc.boolean().map<Choice>((accepted) => ({ k: 'accept', accepted })) },
  { weight: 1, arbitrary: fc.boolean().map<Choice>((confirmed) => ({ k: 'confirm', confirmed })) },
  { weight: 1, arbitrary: fc.constant<Choice>({ k: 'tick' }) },
  { weight: 1, arbitrary: fc.integer({ min: -2, max: 8 }).map<Choice>((value) => ({ k: 'junkStake', value })) },
);

function toAction(s: GameState, c: Choice): Action {
  const at = 0;
  const r = s.phase === 'playing' ? currentRiddle(s) : null;
  switch (c.k) {
    case 'true':
      return { type: 'submitAnswer', text: r ? r.trueAnswer.canonical : 'x', elapsedMs: 0, at };
    case 'decoy':
      return { type: 'submitAnswer', text: r ? r.decoyAnswer.canonical : 'x', elapsedMs: 0, at };
    case 'wrong':
      return { type: 'submitAnswer', text: c.text, elapsedMs: 0, at };
    case 'timeout':
      return { type: 'timeout', elapsedMs: 60000, at };
    case 'accept':
      return { type: 'acceptHelpOffer', accepted: c.accepted, at };
    case 'confirm':
      return { type: 'confirmAlone', confirmed: c.confirmed, at };
    case 'tick':
      return { type: 'tick', at };
    case 'junkStake':
      return { type: 'pickStake', value: c.value, at };
  }
}

describe('Property 2: Drift stays in range and reaching 3 ends the game', () => {
  it('drift is always 0..3; first drift===3 state is the pulled ending and locks the game', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.boolean(),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.array(choiceArb, { minLength: 0, maxLength: 80 }),
        (seed, assist, stake, path, choices) => {
          let s = newGame(seed, assist);
          const setup: Action[] = [
            { type: 'pickStake', value: stake, at: 0 },
            { type: 'choosePath', path, at: 0 },
            ...(path === 'alone' ? [{ type: 'confirmAlone', confirmed: true, at: 0 } as Action] : []),
          ];
          for (const a of setup) {
            const r = step(s, a);
            expect(r.ok).toBe(true);
            if (r.ok) s = r.state;
          }

          let sawDrift3 = false;
          for (const c of choices) {
            const before = s;
            const r = step(s, toAction(s, c));
            if (!r.ok) {
              // rejected actions must not change state, and ended games reject everything
              if (before.ending !== null) expect(r.reason).toBe('gameEnded');
              continue;
            }
            expect(sawDrift3).toBe(false); // nothing accepted after the pulled state
            s = r.state;
            expect([0, 1, 2, 3]).toContain(s.drift);
            if (s.drift === 3) {
              sawDrift3 = true;
              expect(s.ending).toBe('pulled');
              expect(s.phase).toBe('ended');
            } else {
              expect(s.ending).not.toBe('pulled');
            }
          }
          if (sawDrift3) {
            const r = step(s, { type: 'tick', at: 0 });
            expect(r).toEqual({ ok: false, reason: 'gameEnded' });
          }
        },
      ),
    );
  });
});
