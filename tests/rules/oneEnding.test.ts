import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import './setup';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 10: Exactly one ending, and no action accepted after it
// **Validates: Requirements 17.11, 13.1, 13.2**

type Op = 'true' | 'decoy' | 'wrong' | 'timeout';

const opArb = fc.constantFrom<Op>('true', 'decoy', 'wrong', 'wrong', 'timeout');

/** Every action type, used to probe a finished game. */
function probes(seed: number): Action[] {
  return [
    { type: 'pickStake', value: 3, at: 0 },
    { type: 'choosePath', path: 'guide', at: 0 },
    { type: 'choosePath', path: 'alone', at: 0 },
    { type: 'confirmAlone', confirmed: true, at: 0 },
    { type: 'confirmAlone', confirmed: false, at: 0 },
    { type: 'acceptHelpOffer', accepted: true, at: 0 },
    { type: 'acceptHelpOffer', accepted: false, at: 0 },
    { type: 'submitAnswer', text: 'anything', elapsedMs: 0, at: 0 },
    { type: 'timeout', elapsedMs: 60000, at: 0 },
    { type: 'tick', at: seed },
  ];
}

describe('Property 10: Exactly one ending, and no action accepted after it', () => {
  it('at most one ending ever occurs; after it every action except newGame is rejected unchanged; newGame resets', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 1, max: 5 }),
        fc.constantFrom('guide' as const, 'alone' as const),
        fc.boolean(),
        fc.array(opArb, { minLength: 1, maxLength: 80 }),
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.boolean(),
        (seed, stake, path, assist, ops, newSeed, newAssist) => {
          const endingEvents: string[] = [];
          const run = (s: GameState, a: Action): GameState => {
            const r = step(s, a);
            expect(r.ok).toBe(true);
            if (!r.ok) throw new Error('unexpected rejection');
            for (const e of r.events) if (e.type === 'endingReached') endingEvents.push(e.kind);
            return r.state;
          };

          let s = run(newGame(seed, assist), { type: 'pickStake', value: stake, at: 0 });
          s = run(s, { type: 'choosePath', path, at: 0 });
          if (path === 'alone') s = run(s, { type: 'confirmAlone', confirmed: true, at: 0 });

          for (const op of ops) {
            if (s.ending !== null) break;
            if (s.helpOfferPending) s = run(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
            const r = currentRiddle(s)!;
            if (op === 'timeout' && !s.assistMode) {
              s = run(s, { type: 'timeout', elapsedMs: 60000, at: 0 });
            } else {
              const text =
                op === 'true'
                  ? r.trueAnswer.canonical
                  : op === 'decoy'
                    ? r.decoyAnswer.canonical
                    : 'zzzz';
              s = run(s, { type: 'submitAnswer', text, elapsedMs: 0, at: 0 });
            }
            // At most one ending event so far, and it matches state.
            expect(endingEvents.length).toBeLessThanOrEqual(1);
            expect(endingEvents.length === 1).toBe(s.ending !== null);
          }

          if (s.ending === null) return; // no ending reached in this sequence

          expect(endingEvents).toEqual([s.ending]);
          expect(['exit', 'swap', 'pulled']).toContain(s.ending);

          // Every non-newGame action is rejected and the state is unchanged.
          const frozen = structuredClone(s);
          for (const a of probes(seed)) {
            const r = step(s, a);
            expect(r).toEqual({ ok: false, reason: 'gameEnded' });
            expect(s).toEqual(frozen);
          }

          // newGame is accepted and resets everything.
          const r = step(s, { type: 'newGame', seed: newSeed, at: 0, assistMode: newAssist });
          expect(r.ok).toBe(true);
          if (!r.ok) return;
          expect(r.state).toEqual(newGame(newSeed, newAssist));
          expect(r.state.ending).toBeNull();
          expect(r.state.phase).toBe('stakePick');
          expect(r.state.step).toBe(1);
          expect(r.state.drift).toBe(0);
          expect(r.state.ghostInfluence).toBe(0);
          expect(r.state.helpOffersMade).toBe(0);
          expect(r.state.gateWarningGiven).toBe(false);
        },
      ),
    );
  });

  it('three wrong answers produce exactly one Pulled ending, then everything is rejected', () => {
    let s = newGame(11);
    for (const a of [
      { type: 'pickStake', value: 2, at: 0 },
      { type: 'choosePath', path: 'guide', at: 0 },
    ] as Action[]) {
      const r = step(s, a);
      if (!r.ok) throw new Error(r.reason);
      s = r.state;
    }
    for (let i = 0; i < 3; i++) {
      const r = step(s, { type: 'submitAnswer', text: 'zzzz', elapsedMs: 0, at: 0 });
      if (!r.ok) throw new Error(r.reason);
      s = r.state;
    }
    expect(s.ending).toBe('pulled');
    expect(step(s, { type: 'submitAnswer', text: 'zzzz', elapsedMs: 0, at: 0 })).toEqual({
      ok: false,
      reason: 'gameEnded',
    });
  });
});
