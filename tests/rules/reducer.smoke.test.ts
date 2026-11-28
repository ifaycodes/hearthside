import { describe, expect, it } from 'vitest';
import { currentRiddle, newGame, step } from '../../src/rules';
import type { GameState } from '../../src/rules';

function ok(s: GameState, a: Parameters<typeof step>[1]): GameState {
  const r = step(s, a);
  if (!r.ok) throw new Error(`rejected: ${r.reason}`);
  return r.state;
}

describe('reducer smoke', () => {
  it('all true answers reach the Exit_Ending, then reject actions', () => {
    for (const path of ['guide', 'alone'] as const) {
      let s = ok(newGame(7), { type: 'pickStake', value: 5, at: 0 });
      s = ok(s, { type: 'choosePath', path, at: 0 });
      if (path === 'alone') s = ok(s, { type: 'confirmAlone', confirmed: true, at: 0 });
      for (let i = 0; i < 40 && s.ending === null; i++) {
        s = ok(s, {
          type: 'submitAnswer',
          text: currentRiddle(s)!.trueAnswer.canonical,
          elapsedMs: 0,
          at: 0,
        });
      }
      expect(s.ending).toBe('exit');
      expect(step(s, { type: 'tick', at: 0 })).toEqual({ ok: false, reason: 'gameEnded' });
    }
  });

  it('rejects bad stake and assist-mode timeout; three wrongs pull', () => {
    const s0 = newGame(1, true);
    expect(step(s0, { type: 'pickStake', value: 6, at: 0 })).toEqual({ ok: false, reason: 'invalidStake' });
    let s = ok(s0, { type: 'pickStake', value: 1, at: 0 });
    s = ok(s, { type: 'choosePath', path: 'guide', at: 0 });
    expect(step(s, { type: 'timeout', elapsedMs: 60000, at: 0 })).toEqual({ ok: false, reason: 'timeoutInAssistMode' });
    for (let i = 0; i < 3; i++) s = ok(s, { type: 'submitAnswer', text: 'zzzz', elapsedMs: 0, at: 0 });
    expect(s.ending).toBe('pulled');
  });
});
