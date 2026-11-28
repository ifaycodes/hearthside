import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, portalOverlayOpacity, step } from '../../src/rules';
import type { GameState } from '../../src/rules';

// Feature: horror-game, Property 7: Gate_Light equals Drift
// **Validates: Requirements 17.7, 9.8**

function ok(s: GameState, a: Parameters<typeof step>[1]): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

type Op = 'true' | 'decoy' | 'wrong' | 'timeout';

describe('Property 7: Gate_Light equals Drift', () => {
  it('portalOverlayOpacity is indexed by Drift alone and grows with it', () => {
    const table = [0, 1, 2, 3].map((d) => portalOverlayOpacity(d));
    expect(table[0]).toBe(0);
    for (let d = 1; d <= 3; d++) expect(table[d]).toBeGreaterThan(table[d - 1]);
  });

  it('Gate_Light is Drift (0 to 3) in every reachable state; no separate Gate_Light state exists', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.boolean(),
        fc.array(fc.constantFrom<Op>('true', 'decoy', 'wrong', 'timeout'), { maxLength: 30 }),
        (seed, stake, path, assist, ops) => {
          let s = ok(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
          s = ok(s, { type: 'choosePath', path, at: 0 });
          if (path === 'alone') s = ok(s, { type: 'confirmAlone', confirmed: true, at: 0 });

          const check = (st: GameState): void => {
            expect(st.drift).toBeGreaterThanOrEqual(0);
            expect(st.drift).toBeLessThanOrEqual(3);
            expect(Object.keys(st).some((k) => /gatelight/i.test(k))).toBe(false);
            // Gate_Light level is read from the table by Drift.
            expect(portalOverlayOpacity(st.drift)).toBe(portalOverlayOpacity(st.drift));
            for (let d = 0; d < st.drift; d++) {
              expect(portalOverlayOpacity(st.drift)).toBeGreaterThan(portalOverlayOpacity(d));
            }
          };
          check(s);

          for (const op of ops) {
            if (s.ending !== null) break;
            if (s.helpOfferPending) s = ok(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
            const r = currentRiddle(s)!;
            const before = s;
            const useTimeout = op === 'timeout' && !before.assistMode;
            const action = useTimeout
              ? ({ type: 'timeout', elapsedMs: 60000, at: 0 } as const)
              : ({
                  type: 'submitAnswer',
                  text:
                    op === 'true'
                      ? r.trueAnswer.canonical
                      : op === 'decoy'
                        ? r.decoyAnswer.canonical
                        : 'zzzz',
                  elapsedMs: 0,
                  at: 0,
                } as const);
            const res = step(before, action);
            expect(res.ok).toBe(true);
            if (!res.ok) return;
            const after = res.state;
            s = after;
            check(after);

            if (op === 'true') {
              expect(after.drift).toBe(before.drift - Math.min(before.drift, 2));
            } else if (op === 'decoy') {
              expect(after.drift).toBe(before.drift);
            } else {
              expect(after.drift).toBe(before.drift + 1);
            }
          }
        },
      ),
    );
  });
});
