import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 1: Step stays in range and 13+ ends the game
// **Validates: Requirements 17.2, 8.6, 8.7**

type Choice =
  | { k: 'true' }
  | { k: 'decoy' }
  | { k: 'wrong'; text: string }
  | { k: 'timeout' }
  | { k: 'accept'; accepted: boolean }
  | { k: 'confirm'; confirmed: boolean }
  | { k: 'tick' }
  | { k: 'path'; path: 'guide' | 'alone' }
  | { k: 'stake'; value: number };

const choiceArb: fc.Arbitrary<Choice> = fc.oneof(
  { weight: 6, arbitrary: fc.constant<Choice>({ k: 'true' }) },
  { weight: 3, arbitrary: fc.constant<Choice>({ k: 'decoy' }) },
  { weight: 2, arbitrary: fc.string({ maxLength: 12 }).map<Choice>((text) => ({ k: 'wrong', text })) },
  { weight: 1, arbitrary: fc.constant<Choice>({ k: 'timeout' }) },
  { weight: 2, arbitrary: fc.boolean().map<Choice>((accepted) => ({ k: 'accept', accepted })) },
  { weight: 1, arbitrary: fc.boolean().map<Choice>((confirmed) => ({ k: 'confirm', confirmed })) },
  { weight: 1, arbitrary: fc.constant<Choice>({ k: 'tick' }) },
  { weight: 1, arbitrary: fc.constantFrom<'guide' | 'alone'>('guide', 'alone').map<Choice>((path) => ({ k: 'path', path })) },
  { weight: 1, arbitrary: fc.integer({ min: -2, max: 8 }).map<Choice>((value) => ({ k: 'stake', value })) },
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
    case 'path':
      return { type: 'choosePath', path: c.path, at };
    case 'stake':
      return { type: 'pickStake', value: c.value, at };
  }
}

function start(seed: number, assist: boolean, stake: number, path: 'guide' | 'alone'): GameState {
  const run = (s: GameState, a: Action): GameState => {
    const r = step(s, a);
    if (!r.ok) throw new Error(`setup rejected: ${r.reason}`);
    return r.state;
  };
  let s = run(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
  s = run(s, { type: 'choosePath', path, at: 0 });
  if (path === 'alone') s = run(s, { type: 'confirmAlone', confirmed: true, at: 0 });
  return s;
}

describe('Property 1: step range and Exit_Ending', () => {
  it('step stays 0..13 and the first state with step >= 13 has ending exit', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.boolean(),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom<'guide' | 'alone'>('guide', 'alone'),
        fc.array(choiceArb, { minLength: 0, maxLength: 150 }),
        (seed, assist, stake, path, choices) => {
          let s = start(seed, assist, stake, path);
          expect(s.step).toBe(1);
          let reached13 = false;
          for (const c of choices) {
            const r = step(s, toAction(s, c));
            if (!r.ok) continue; // rejected actions leave state unchanged
            s = r.state;
            expect(s.step).toBeGreaterThanOrEqual(0);
            expect(s.step).toBeLessThanOrEqual(13);
            if (s.step >= 13 && !reached13) {
              reached13 = true;
              expect(s.ending).toBe('exit');
            }
            if (s.ending === 'exit') expect(s.step).toBeGreaterThanOrEqual(13);
          }
        },
      ),
    );
  });

  it('a fresh game starts on step 1', () => {
    expect(newGame(1).step).toBe(1);
  });
});
