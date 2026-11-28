import fc from 'fast-check';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import './setup';
import { RIDDLES } from '../../src/data/riddles';
import {
  HARD_RIDDLE_STEP_VALUE,
  NORMAL_STEP_VALUE,
  STEP_COUNT,
  buildRiddleQueue,
  currentRiddle,
  newGame,
  step,
  stepValue,
} from '../../src/rules';
import type { Action, GameState } from '../../src/rules';

// Feature: horror-game, Property 8: Stake and Step_Value
// **Validates: Requirements 17.8, 3.5, 8.1**

const HARD_IDS = new Set(RIDDLES.filter((r) => r.difficulty === 'hard').map((r) => r.id));

function ok(s: GameState, a: Action): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

function listTs(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? listTs(p) : p.endsWith('.ts') ? [p] : [];
  });
}

describe('Property 8: Stake and Step_Value', () => {
  it('step values are fixed at 3 and 1', () => {
    expect(HARD_RIDDLE_STEP_VALUE).toBe(3);
    expect(NORMAL_STEP_VALUE).toBe(1);
  });

  it('bank has at least 5 hard riddles', () => {
    expect(HARD_IDS.size).toBeGreaterThanOrEqual(5);
  });

  it('the queue holds exactly Stake distinct Hard_Riddles', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 0x7fffffff }),
        (stake, seed) => {
          const q = buildRiddleQueue(seed, stake);
          const hardByBank = q.order.filter((id) => HARD_IDS.has(id));
          expect(hardByBank.length).toBe(stake);
          expect(q.hardPositions.size).toBe(stake);
          for (const i of q.hardPositions) {
            expect(HARD_IDS.has(q.order[i])).toBe(true);
          }
          expect(new Set(hardByBank).size).toBe(stake);
        },
      ),
    );
  });

  it('a Hard_Riddle is worth 3, every other riddle 1, and a True_Answer moves by that value', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.constantFrom<'guide' | 'alone'>('guide', 'alone'),
        (stake, seed, path) => {
          let s = newGame(seed);
          s = ok(s, { type: 'pickStake', value: stake, at: 0 });
          s = ok(s, { type: 'choosePath', path, at: 0 });
          if (s.phase === 'confirmAlone') {
            s = ok(s, { type: 'confirmAlone', confirmed: true, at: 0 });
          }
          let hardSeen = 0;
          for (let guard = 0; guard < 200 && s.ending === null; guard++) {
            if (s.helpOfferPending) s = ok(s, { type: 'acceptHelpOffer', accepted: false, at: 0 });
            const r = currentRiddle(s)!;
            const isHard = s.riddleQueue.hardPositions.has(s.currentRiddleIndex);
            expect(isHard).toBe(HARD_IDS.has(r.id));
            const value = stepValue(s);
            expect(value).toBe(isHard ? 3 : 1);
            if (isHard) hardSeen++;
            const before = s.step;
            s = ok(s, { type: 'submitAnswer', text: r.trueAnswer.canonical, elapsedMs: 0, at: 0 });
            expect(s.step).toBe(Math.min(STEP_COUNT, before + value));
          }
          expect(s.ending).toBe('exit');
          expect(hardSeen).toBeLessThanOrEqual(stake);
        },
      ),
    );
  });

  it('the step value does not depend on the seed draw (same riddle, same value)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }),
        fc.integer({ min: 0, max: 0x7fffffff }),
        fc.integer({ min: 0, max: 0x7fffffff }),
        (stake, seedA, seedB) => {
          const value = (seed: number) => {
            let s = ok(newGame(seed), { type: 'pickStake', value: stake, at: 0 });
            s = ok(s, { type: 'choosePath', path: 'guide', at: 0 });
            return stepValue(s) === (s.riddleQueue.hardPositions.has(s.currentRiddleIndex) ? 3 : 1);
          };
          expect(value(seedA)).toBe(true);
          expect(value(seedB)).toBe(true);
        },
      ),
    );
  });

  it('the UI never reads or shows the step value', () => {
    const files = listTs('src').filter((f) => !/^src[\\/]rules[\\/]/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/\bstepValue\b|HARD_RIDDLE_STEP_VALUE|NORMAL_STEP_VALUE/);
    }
  });
});
