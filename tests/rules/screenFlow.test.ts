// Unit tests for the screen flow: stakePick -> pathChoice -> confirmAlone -> playing.
// Drives the real app shell (no DOM needed) and the pure view helpers.
// Requirements 3.5, 4.2, 4.3, 4.4, 4.5.
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/ui/app';
import type { App } from '../../src/ui/app';
import { modeFor } from '../../src/ui/pathChoiceView';
import { parseStake } from '../../src/ui/stakeView';

let app: App;
afterEach(() => app?.destroy());

function start(): App {
  app = createApp(12345, () => 0);
  return app;
}

describe('screen flow', () => {
  it('starts on the Stake question', () => {
    start();
    expect(app.getState().phase).toBe('stakePick');
    expect(modeFor(app.getState())).toBeNull();
  });

  it('keeps the picker open for invalid Stake input (Req 3.5)', () => {
    start();
    for (const raw of ['', '0', '6', '-1', '2.5', 'abc', '99']) {
      expect(parseStake(raw)).toBeNull();
    }
    for (const value of [0, 6, -1, 2.5, NaN, 99]) {
      const r = app.dispatch({ type: 'pickStake', value });
      expect(r.ok).toBe(false);
      expect(app.getState().phase).toBe('stakePick');
      expect(app.getState().stake).toBeNull();
    }
    expect(parseStake(' 3 ')).toBe(3);
  });

  it('moves to the help question after a valid Stake (Req 4.1)', () => {
    start();
    expect(app.dispatch({ type: 'pickStake', value: 3 }).ok).toBe(true);
    expect(app.getState().phase).toBe('pathChoice');
    expect(app.getState().stake).toBe(3);
    expect(modeFor(app.getState())).toBe('help');
  });

  it('asks "Are you sure?" when the Player goes alone (Req 4.2)', () => {
    start();
    app.dispatch({ type: 'pickStake', value: 2 });
    app.dispatch({ type: 'choosePath', path: 'alone' });
    expect(app.getState().phase).toBe('confirmAlone');
    expect(modeFor(app.getState())).toBe('confirm');
  });

  it('declining the confirmation returns to the help question (Req 4.4)', () => {
    start();
    app.dispatch({ type: 'pickStake', value: 2 });
    app.dispatch({ type: 'choosePath', path: 'alone' });
    app.dispatch({ type: 'confirmAlone', confirmed: false });
    expect(app.getState().phase).toBe('pathChoice');
    expect(app.getState().path).toBeNull();
    expect(modeFor(app.getState())).toBe('help');
  });

  it('confirming starts play on the Alone path (Req 4.3)', () => {
    start();
    app.dispatch({ type: 'pickStake', value: 5 });
    app.dispatch({ type: 'choosePath', path: 'alone' });
    app.dispatch({ type: 'confirmAlone', confirmed: true });
    const s = app.getState();
    expect(s.phase).toBe('playing');
    expect(s.path).toBe('alone');
    expect(s.step).toBe(1);
  });

  it('can decline, return, then take the Guide path without confirmation (Req 4.5)', () => {
    start();
    app.dispatch({ type: 'pickStake', value: 1 });
    app.dispatch({ type: 'choosePath', path: 'alone' });
    app.dispatch({ type: 'confirmAlone', confirmed: false });
    app.dispatch({ type: 'choosePath', path: 'guide' });
    expect(app.getState().phase).toBe('playing');
    expect(app.getState().path).toBe('guide');
  });

  it('rejects out-of-order actions without changing phase', () => {
    start();
    expect(app.dispatch({ type: 'choosePath', path: 'guide' }).ok).toBe(false);
    expect(app.dispatch({ type: 'confirmAlone', confirmed: true }).ok).toBe(false);
    expect(app.getState().phase).toBe('stakePick');
  });
});
