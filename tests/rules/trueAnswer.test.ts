import './setup';
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';
import { currentRiddle, newGame, step, stepValue } from '../../src/rules';
import type { GameState, PathKind } from '../../src/rules';

// Feature: horror-game, Property 4: True_Answer effect
// **Validates: Requirements 17.4, 8.1, 8.2, 9.5**

type Move = 'true' | 'decoy' | 'wrong' | 'timeout';

function ok(s: GameState, a: Parameters<typeof step>[1]): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

function apply(s: GameState, m: Move, accept: boolean): GameState {
  if (s.helpOfferPending) s = ok(s, { type: 'acceptHelpOffer', accepted: accept, at: 0 });
  const r = currentRiddle(s)!;
  switch (m) {
    case 'true':
      return ok(s, { type: 'submitAnswer', text: r.trueAnswer.canonical, elapsedMs: 0, at: 0 });
    case 'decoy':
      return ok(s, { type: 'submitAnswer', text: r.decoyAnswer.canonical, elapsedMs: 0, at: 0 });
    case 'wrong':
      return ok(s, { type: 'submitAnswer', text: 'zzzz qqqq', elapsedMs: 0, at: 0 });
    case 'timeout':
      return s.assistMode
        ? ok(s, { type: 'submitAnswer', text: 'zzzz qqqq', elapsedMs: 0, at: 0 })
        : ok(s, { type: 'timeout', elapsedMs: 60000, at: 0 });
  }
}

describe('Property 4: True_Answer effect', () => {
  it('forward by Step_Value, Drift down by min(Drift,2), Gate_Light equals Drift', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom<PathKind>('guide', 'alone'),
        fc.boolean(),
        fc.array(
          fc.record({
            m: fc.constantFrom<Move>('true', 'decoy', 'wrong', 'timeout'),
            accept: fc.boolean(),
          }),
          { maxLength: 30 },
        ),
        (seed, stake, path, assist, moves) => {
          let s = ok(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
          s = ok(s, { type: 'choosePath', path, at: 0 });
          if (path === 'alone') s = ok(s, { type: 'confirmAlone', confirmed: true, at: 0 });

          const check = (before: GameState) => {
            if (before.helpOfferPending) before = ok(before, { type: 'acceptHelpOffer', accepted: false, at: 0 });
            const sv = stepValue(before);
            const r = currentRiddle(before)!;
            const res = step(before, {
              type: 'submitAnswer',
              text: r.trueAnswer.canonical,
              elapsedMs: 0,
              at: 0,
            });
            expect(res.ok).toBe(true);
            if (!res.ok) return;
            const after = res.state;
            const expectedDrift = before.drift - Math.min(before.drift, 2);
            const expectedStep = Math.min(13, before.step + sv);

            expect(after.drift).toBe(expectedDrift);
            expect(after.step).toBe(expectedStep);
            if (expectedStep >= 13) expect(after.ending).toBe('exit');
            else expect(after.ending).toBeNull();

            // Gate_Light level equals Drift, so it brightens by the Drift reduction.
            const levels = before.drift - after.drift;
            expect(levels).toBe(Math.min(before.drift, 2));
            const dc = res.events.find((e) => e.type === 'driftChanged');
            if (levels > 0) {
              expect(dc).toBeDefined();
              if (dc && dc.type === 'driftChanged') {
                expect(dc.from).toBe(before.drift);
                expect(dc.to).toBe(after.drift);
              }
            } else {
              expect(dc).toBeUndefined();
            }
          };

          for (const { m, accept } of moves) {
            if (s.ending !== null) break;
            check(s);
            s = apply(s, m, accept);
          }
          if (s.ending === null) check(s);
        },
      ),
    );
  });

  it('example: Drift 2 and Drift 1 on a True_Answer', () => {
    let s = ok(newGame(3), { type: 'pickStake', value: 1, at: 0 });
    s = ok(s, { type: 'choosePath', path: 'guide', at: 0 });
    s = apply(s, 'wrong', false);
    s = apply(s, 'wrong', false);
    expect(s.drift).toBe(2);
    const sv = stepValue(s);
    const before = s.step;
    s = apply(s, 'true', false);
    expect(s.drift).toBe(0);
    expect(s.step).toBe(Math.min(13, before + sv));
  });
});
