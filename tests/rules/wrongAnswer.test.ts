import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { GameState } from '../../src/rules';

// Feature: horror-game, Property 6: Wrong_Answer and timeout effect
// **Validates: Requirements 17.6, 9.1, 8.5**

function ok(s: GameState, a: Parameters<typeof step>[1]): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

type Op = 'true' | 'decoy' | 'wrong' | 'timeout';

/** Play a prefix of operations; stops early if the game ends. */
function play(s0: GameState, ops: Op[]): GameState {
  let s = s0;
  for (const op of ops) {
    if (s.ending !== null) break;
    if (s.helpOfferPending) s = ok(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
    const r = currentRiddle(s)!;
    if (op === 'timeout' && !s.assistMode) {
      s = ok(s, { type: 'timeout', elapsedMs: 60000, at: 0 });
    } else {
      const text =
        op === 'true' ? r.trueAnswer.canonical : op === 'decoy' ? r.decoyAnswer.canonical : 'zzzz';
      s = ok(s, { type: 'submitAnswer', text, elapsedMs: 0, at: 0 });
    }
  }
  return s;
}

describe('Property 6: Wrong_Answer and timeout effect', () => {
  it('raises Drift by exactly 1 (Pulled_Ending at 3), sets Drift_Side on first rise, leaves step unchanged', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.boolean(),
        fc.array(fc.constantFrom<Op>('true', 'decoy', 'wrong', 'timeout'), { maxLength: 12 }),
        fc.constantFrom<'wrong' | 'timeout'>('wrong', 'timeout'),
        (seed, stake, path, assist, prefix, kind) => {
          let s = ok(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
          s = ok(s, { type: 'choosePath', path, at: 0 });
          if (path === 'alone') s = ok(s, { type: 'confirmAlone', confirmed: true, at: 0 });
          s = play(s, prefix);
          fc.pre(s.ending === null);
          if (s.helpOfferPending) s = ok(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });

          const before = s;
          const action =
            kind === 'timeout' && !before.assistMode
              ? ({ type: 'timeout', elapsedMs: 60000, at: 0 } as const)
              : ({ type: 'submitAnswer', text: 'zzzz', elapsedMs: 0, at: 0 } as const);
          const r = step(before, action);
          expect(r.ok).toBe(true);
          if (!r.ok) return;
          const after = r.state;

          expect(after.drift).toBe(before.drift + 1);
          expect(after.step).toBe(before.step);
          // Gate_Light level equals Drift (the state keeps one value for both).
          expect(after.drift).toBeGreaterThanOrEqual(0);
          expect(after.drift).toBeLessThanOrEqual(3);
          // Drift_Side is set on the first rise and kept while Drift stays above 0.
          if (before.drift === 0) expect(after.driftSide).toBe(before.nextDriftSide);
          else expect(after.driftSide).toBe(before.driftSide);
          if (after.drift === 3) expect(after.ending).toBe('pulled');
          else expect(after.ending).toBeNull();
        },
      ),
    );
  });

  it('timeout is rejected in Assist_Mode', () => {
    let s = ok(newGame(3, true), { type: 'pickStake', value: 2, at: 0 });
    s = ok(s, { type: 'choosePath', path: 'guide', at: 0 });
    expect(step(s, { type: 'timeout', elapsedMs: 60000, at: 0 })).toEqual({
      ok: false,
      reason: 'timeoutInAssistMode',
    });
  });
});
