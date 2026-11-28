import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { GameState } from '../../src/rules';

// Feature: horror-game, Property 15: Assist_Mode and timeout behavior
// **Validates: Requirements 17.16, 7.2, 7.3**

function ok(s: GameState, a: Parameters<typeof step>[1]): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

type Op = 'true' | 'decoy' | 'wrong';

function setup(seed: number, stake: number, path: 'guide' | 'alone', assist: boolean, ops: Op[]) {
  let s = ok(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
  s = ok(s, { type: 'choosePath', path, at: 0 });
  if (path === 'alone') s = ok(s, { type: 'confirmAlone', confirmed: true, at: 0 });
  for (const op of ops) {
    if (s.ending !== null) break;
    if (s.helpOfferPending) s = ok(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
    const r = currentRiddle(s)!;
    const text =
      op === 'true' ? r.trueAnswer.canonical : op === 'decoy' ? r.decoyAnswer.canonical : 'zzzz';
    s = ok(s, { type: 'submitAnswer', text, elapsedMs: 0, at: 0 });
  }
  fc.pre(s.ending === null);
  if (s.helpOfferPending) s = ok(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
  return s;
}

const common = [
  fc.integer({ min: 0, max: 0x7fffffff }),
  fc.integer({ min: 1, max: 5 }),
  fc.constantFrom('guide' as const, 'alone' as const),
  fc.array(fc.constantFrom<Op>('true', 'decoy', 'wrong'), { maxLength: 12 }),
  fc.integer({ min: 0, max: 600000 }),
] as const;

describe('Property 15: Assist_Mode and timeout behavior', () => {
  it('with Assist_Mode on, a timeout is rejected and state is unchanged', () => {
    fc.assert(
      fc.property(...common, (seed, stake, path, ops, elapsed) => {
        const s = setup(seed, stake, path, true, ops);
        const snapshot = structuredClone(s);
        const r = step(s, { type: 'timeout', elapsedMs: elapsed, at: 0 });
        expect(r).toEqual({ ok: false, reason: 'timeoutInAssistMode' });
        expect(s).toEqual(snapshot);
        // Ticks never produce a timeout/state change either.
        const t = step(s, { type: 'tick', at: 1 });
        if (t.ok) expect(t.state.drift).toBe(s.drift);
        expect(s).toEqual(snapshot);
      }),
    );
  });

  it('with Assist_Mode off, a timeout acts as a Wrong_Answer (drift +1)', () => {
    fc.assert(
      fc.property(...common, (seed, stake, path, ops, _elapsed) => {
        const s = setup(seed, stake, path, false, ops);
        const timed = step(s, { type: 'timeout', elapsedMs: 60000, at: 0 });
        const wrong = step(s, { type: 'submitAnswer', text: 'zzzz', elapsedMs: 0, at: 0 });
        expect(timed.ok).toBe(true);
        expect(wrong.ok).toBe(true);
        if (!timed.ok || !wrong.ok) return;
        expect(timed.state.drift).toBe(s.drift + 1);
        expect(timed.state.step).toBe(s.step);
        expect(timed.state.drift).toBe(wrong.state.drift);
        expect(timed.state.ending).toBe(wrong.state.ending);
      }),
    );
  });
});
