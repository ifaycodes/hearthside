// @vitest-environment jsdom
// Regression (task 17): on the Alone_Path a Wrong_Answer makes a Help_Offer, but
// main.ts used to call keeper.clear() on every answerResolved batch. That hid the
// Keeper_Box and its Yes and No controls while the riddle input stayed disabled,
// so the Player was stuck. This test drives the real main.ts through the UI.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HELP_OFFER_LINES } from '../../src/data/guideLines';

function installBrowserStubs(): void {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  const css = (globalThis as { CSS?: { supports?: unknown } }).CSS;
  if (!css || typeof css.supports !== 'function') {
    (globalThis as { CSS: unknown }).CSS = { supports: () => true };
  }
  // jsdom has no media playback. A rejected play() makes the sequencer skip the video.
  HTMLMediaElement.prototype.play = () => Promise.reject(new Error('no playback'));
  HTMLMediaElement.prototype.pause = () => {};
}

async function tick(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
}

function q<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

function clickButton(label: string): void {
  const btn = Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent === label && !b.closest('[hidden]'),
  );
  if (!btn) throw new Error(`Missing button: ${label}`);
  btn.click();
}

function submitAnswer(text: string): void {
  const input = q<HTMLInputElement>('#riddle-answer');
  input.value = text;
  q<HTMLFormElement>('.riddle-form').dispatchEvent(
    new Event('submit', { cancelable: true, bubbles: true }),
  );
}

const keeperBox = (): HTMLElement => q('.keeper-box');
const answerInput = (): HTMLInputElement => q<HTMLInputElement>('#riddle-answer');
const answerSubmit = (): HTMLButtonElement => q<HTMLButtonElement>('.riddle-form button[type="submit"]');

/** Start, Opening, Stake, path question, up to the first riddle Scroll. */
async function playToFirstRiddle(path: 'alone' | 'guide'): Promise<void> {
  clickButton('Start');
  await tick(1600);
  clickButton('Skip');
  await tick(2300);
  const stake = q<HTMLInputElement>('.stake-input');
  stake.value = '1';
  stake.form?.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  if (path === 'alone') {
    clickButton('No, I will go alone');
    clickButton('Yes, alone');
  } else {
    clickButton('Yes, help me');
  }
  // Gate_Opening_Video is skipped, then the crossfade, then the intro Scroll.
  await tick(1500);
  q<HTMLButtonElement>('.intro-continue').click();
  q<HTMLButtonElement>('.start-riddle').click();
  await tick(0);
}

function offerShownAndOperable(): void {
  const box = keeperBox();
  expect(box.hidden).toBe(false);
  expect(box.textContent).toContain(HELP_OFFER_LINES[0]);
  const buttons = Array.from(box.querySelectorAll<HTMLButtonElement>('.path-choice button'));
  expect(buttons.map((b) => b.textContent)).toEqual(['No', 'Yes']);
  for (const b of buttons) {
    expect(b.disabled).toBe(false);
    expect(b.closest('[hidden]')).toBeNull();
  }
  expect(answerInput().disabled).toBe(true);
  expect(answerSubmit().disabled).toBe(true);
}

describe('Help_Offer flow on the Alone_Path (main.ts)', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    document.documentElement.className = '';
    installBrowserStubs();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await import('../../src/main');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('keeps the offer and its controls usable after a Wrong_Answer, and decline re-enables the input', async () => {
    await playToFirstRiddle('alone');
    expect(answerInput().disabled).toBe(false);

    submitAnswer('zzzz');
    offerShownAndOperable();

    // The offer stays up while the Scroll reopens timer runs.
    await tick(3000);
    offerShownAndOperable();

    clickButton('No');
    expect(answerInput().disabled).toBe(false);
    expect(answerSubmit().disabled).toBe(false);

    // The cap is 1, so a second Wrong_Answer makes no new offer.
    await tick(3000);
    submitAnswer('zzzz');
    expect(answerInput().disabled).toBe(false);
    expect(keeperBox().textContent ?? '').not.toContain(HELP_OFFER_LINES[0]);
  });

  it('switches to the Guide_Path when the offer is accepted and enables the input', async () => {
    await playToFirstRiddle('alone');
    submitAnswer('zzzz');
    offerShownAndOperable();

    clickButton('Yes');
    expect(answerInput().disabled).toBe(false);
    expect(answerSubmit().disabled).toBe(false);

    // Guide_Path: a hint is etched on the Scroll for the riddle that follows.
    await tick(3000);
    expect(document.querySelector('.hint-row')?.textContent ?? '').not.toBe('');

    // Accepting ends the offers, so another Wrong_Answer makes no new offer.
    submitAnswer('zzzz');
    await tick(100);
    expect(answerInput().disabled).toBe(false);
  });
});
