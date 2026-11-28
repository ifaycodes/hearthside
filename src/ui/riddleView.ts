// Riddle view: the intro Scroll, then the riddle Scroll with a labelled answer
// input, a Submit control, the Answer_Timer pill and (Guide_Path) the etched
// hint. All of it is DOM for contrast and keyboard access. Holds no game rules:
// it renders Game_State and turns the submit into a `submitAnswer` action. The
// hidden Step_Value is never read.
import { SCROLL_RED_WORD, scrollIntroLines } from '../data/scrollLines';
import { currentRiddle } from '../rules';
import type { GameState } from '../rules';
import type { App } from './app';

/** Delay before the hint starts to etch in, after the Scroll opens (ms). */
export const HINT_ETCH_DELAY_MS = 600;
/** Duration of the left-to-right hint reveal (ms). */
export const HINT_ETCH_DURATION_MS = 1600;

export const EMPTY_ANSWER_MESSAGE = 'Type an answer first.';

/** The one class list every hint uses, good or bad, while it is being cut in. */
const HINT_ETCHING_CLASSES = ['hint-etch', 'etching'] as const;
/** The one class list every hint uses once the reveal has ended. */
const HINT_ETCHED_CLASSES = ['hint-etch', 'etched'] as const;

export interface RiddleViewOptions {
  /** Reads Assist_Mode. Falls back to the game state's own flag. */
  settings?: { get(): Readonly<{ assistMode: boolean }> };
  /** Delay before the etch starts, in ms. Defaults to HINT_ETCH_DELAY_MS. */
  etchDelayMs?: number;
  /** Etch duration in ms. Defaults to HINT_ETCH_DURATION_MS. */
  etchDurationMs?: number;
  /** Called when the visible Scroll changes. The caller blurs the stage while one is up. */
  onScrollChange?: (shown: ScrollShown) => void;
  /** Called once, when the Player presses Continue on the intro Scroll. */
  onIntroDone?: () => void;
}

/** Which Scroll is on screen. */
export type ScrollShown = 'none' | 'intro' | 'riddle';

export interface RiddleView {
  readonly element: HTMLElement;
  /**
   * Lets the riddle Scroll open. It opens now if a riddle is waiting, and after
   * every later answer the Scroll stays closed until this is called again.
   */
  open(): void;
  /** True while the intro Scroll is up or has not been dismissed yet. */
  introPending(): boolean;
  destroy(): void;
}

/** Splits a line around the red word so the caller can colour it. Exported for tests. */
export function splitRedWord(line: string): [string, string, string] | null {
  const i = line.indexOf(` ${SCROLL_RED_WORD} `);
  if (i < 0) return null;
  const start = i + 1;
  return [line.slice(0, start), SCROLL_RED_WORD, line.slice(start + SCROLL_RED_WORD.length)];
}

/** Remaining time as m:ss, rounded up to whole seconds. */
export function formatTimer(remainingMs: number): string {
  const total = Math.ceil(Math.max(0, remainingMs) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

/** True when the text has something other than whitespace in it. */
export function hasAnswerText(text: string): boolean {
  return text.trim().length > 0;
}

/**
 * The hint text for the riddle on screen. Guide path only: the pending hint,
 * good or bad, worded the same way. The caller gets text and nothing else.
 */
export function hintTextFor(state: GameState): string {
  if (state.path !== 'guide' || !state.pendingHint) return '';
  const riddle = currentRiddle(state);
  if (!riddle) return '';
  return state.pendingHint.kind === 'good' ? riddle.goodHint : riddle.badHint;
}

/**
 * Fills the hint row with the hint text and starts the etch. The only function
 * that builds a hint: it takes text and no good-or-bad argument.
 */
function renderHint(row: HTMLElement, text: string): HTMLElement {
  row.textContent = '';
  const etch = document.createElement('span');
  etch.classList.add(...HINT_ETCHING_CLASSES);
  etch.textContent = text;
  row.append(etch);
  row.hidden = false;
  return etch;
}

export function createRiddleView(
  app: App,
  parent: HTMLElement,
  options: RiddleViewOptions = {},
): RiddleView {
  const etchDelay = options.etchDelayMs ?? HINT_ETCH_DELAY_MS;
  const etchDuration = options.etchDurationMs ?? HINT_ETCH_DURATION_MS;

  // Intro Scroll.
  const intro = document.createElement('section');
  intro.className = 'intro-scroll scroll-paper';
  intro.setAttribute('aria-label', 'Before you begin');
  intro.hidden = true;
  const introText = document.createElement('div');
  introText.className = 'intro-text';
  const continueBtn = document.createElement('button');
  continueBtn.type = 'button';
  continueBtn.className = 'intro-continue';
  continueBtn.textContent = 'Continue';
  continueBtn.style.minWidth = '44px';
  continueBtn.style.minHeight = '44px';
  intro.append(introText, continueBtn);

  // Riddle Scroll.
  const root = document.createElement('section');
  root.className = 'riddle-view scroll-paper';
  root.setAttribute('aria-label', 'Riddle');
  root.hidden = true;

  const sign = document.createElement('div');
  sign.className = 'riddle-sign';
  const riddleText = document.createElement('p');
  riddleText.className = 'riddle-text';
  riddleText.id = 'riddle-text';
  sign.append(riddleText);

  const hintRow = document.createElement('p');
  hintRow.className = 'hint-row';
  hintRow.hidden = true;

  const form = document.createElement('form');
  form.className = 'riddle-form';
  form.noValidate = true;
  const label = document.createElement('label');
  label.htmlFor = 'riddle-answer';
  label.textContent = 'Your answer';
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'riddle-answer';
  input.name = 'answer';
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-describedby', 'riddle-text');
  input.style.minHeight = '44px';
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = 'Submit';
  submit.style.minWidth = '44px';
  submit.style.minHeight = '44px';
  const error = document.createElement('p');
  error.className = 'riddle-error';
  error.setAttribute('role', 'alert');
  form.append(label, input, submit, error);

  const timer = document.createElement('p');
  timer.className = 'answer-timer';
  timer.setAttribute('role', 'timer');
  // The countdown changes every second; do not announce each change.
  timer.setAttribute('aria-live', 'off');

  root.append(sign, hintRow, form, timer);
  parent.append(intro, root);

  // The tan box shows only if the scroll image fails to load (as in the Keeper_Box).
  if (typeof Image !== 'undefined') {
    const probe = new Image();
    probe.onerror = () => {
      intro.classList.add('scroll-fallback');
      root.classList.add('scroll-fallback');
    };
    probe.src = '/open_scroll.webp';
  }

  let turnKey = '';
  let introDone = false;
  let etching = false;
  let shown: ScrollShown = 'none';
  let etchDelayTimeout: ReturnType<typeof setTimeout> | null = null;
  let etchEndTimeout: ReturnType<typeof setTimeout> | null = null;

  function assist(state: GameState): boolean {
    return options.settings ? options.settings.get().assistMode : state.assistMode;
  }

  function clearEtchTimers(): void {
    if (etchDelayTimeout !== null) clearTimeout(etchDelayTimeout);
    if (etchEndTimeout !== null) clearTimeout(etchEndTimeout);
    etchDelayTimeout = null;
    etchEndTimeout = null;
    etching = false;
  }

  /** The timer runs only while the riddle Scroll is open and no hint is being etched. */
  function applyHold(): void {
    app.holdTimer(root.hidden || etching);
  }

  function setShown(next: ScrollShown): void {
    if (next === shown) return;
    shown = next;
    options.onScrollChange?.(next);
  }

  /** Closes both Scrolls. The timer is held until the riddle Scroll opens again. */
  function closeScrolls(): void {
    intro.hidden = true;
    root.hidden = true;
    clearEtchTimers();
    setShown('none');
    applyHold();
  }

  /** Reveals the hint after the delay, holds the timer until the reveal ends. */
  function startEtch(etch: HTMLElement): void {
    clearEtchTimers();
    etching = true;
    applyHold();
    etchEndTimeout = setTimeout(() => {
      etchEndTimeout = null;
      etching = false;
      etch.classList.remove(...HINT_ETCHING_CLASSES);
      etch.classList.add(...HINT_ETCHED_CLASSES);
      applyHold();
      renderTimer();
    }, etchDelay + etchDuration);
  }

  function renderTimer(): void {
    const state = app.getState();
    if (assist(state)) {
      timer.hidden = true;
      timer.textContent = '';
      return;
    }
    const left = app.getRemainingMs();
    timer.hidden = left === null;
    timer.textContent = left === null ? '' : formatTimer(left);
  }

  function keyOf(state: GameState): string {
    const q = state.riddleQueue;
    return `${q.seed}:${q.reshuffleCount}:${q.cursor}:${state.currentRiddleIndex}:${state.turn}`;
  }

  /** Opens the riddle Scroll for the turn and starts the hint etch if any. */
  function openRiddle(state: GameState): void {
    const riddle = currentRiddle(state);
    if (!riddle) return;
    intro.hidden = true;
    root.hidden = false;
    setShown('riddle');
    riddleText.textContent = riddle.text;
    input.value = '';
    error.textContent = '';
    const hint = hintTextFor(state);
    if (hint !== '') startEtch(renderHint(hintRow, hint));
    else {
      hintRow.textContent = '';
      hintRow.hidden = true;
      clearEtchTimers();
      applyHold();
    }
  }

  function showIntro(state: GameState): void {
    clearEtchTimers();
    root.hidden = true;
    intro.hidden = false;
    setShown('intro');
    introText.textContent = '';
    for (const line of scrollIntroLines(state.path === 'guide')) {
      const p = document.createElement('p');
      const parts = splitRedWord(line);
      if (parts) {
        const red = document.createElement('strong');
        red.className = 'intro-true';
        red.textContent = parts[1];
        p.append(parts[0], red, parts[2]);
      } else {
        p.textContent = line;
      }
      introText.append(p);
    }
    applyHold();
    continueBtn.focus({ preventScroll: true });
  }

  function riddleWaiting(state: GameState): boolean {
    return state.phase === 'playing' && state.ending === null && currentRiddle(state) !== undefined;
  }

  function syncLock(state: GameState): void {
    const locked = state.helpOfferPending;
    input.disabled = locked;
    submit.disabled = locked;
  }

  function render(state: GameState): void {
    if (!riddleWaiting(state)) {
      closeScrolls();
      turnKey = '';
      return;
    }

    const key = keyOf(state);
    if (key !== turnKey) {
      turnKey = key;
      // The intro Scroll comes first. After every answer the Scroll stays closed
      // (so the Token can be seen) until open() is called.
      if (state.turn === 0 && !introDone) showIntro(state);
      else closeScrolls();
    }
    syncLock(state);
    applyHold();
    renderTimer();
  }

  continueBtn.addEventListener('click', () => {
    introDone = true;
    closeScrolls();
    options.onIntroDone?.();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = input.value;
    if (!hasAnswerText(text)) {
      error.textContent = EMPTY_ANSWER_MESSAGE;
      input.focus({ preventScroll: true });
      return;
    }
    error.textContent = '';
    const result = app.dispatch({ type: 'submitAnswer', text });
    if (!result.ok && result.reason === 'emptyAnswer') {
      error.textContent = EMPTY_ANSWER_MESSAGE;
    }
  });

  const unsubscribe = app.subscribe((state) => render(state));
  render(app.getState());

  return {
    element: root,
    open() {
      const state = app.getState();
      if (!riddleWaiting(state) || shown === 'intro' || shown === 'riddle') return;
      introDone = true;
      openRiddle(state);
      syncLock(state);
      if (!state.helpOfferPending) input.focus({ preventScroll: true });
      renderTimer();
    },
    introPending() {
      return !introDone && shown === 'intro';
    },
    destroy() {
      unsubscribe();
      clearEtchTimers();
      app.holdTimer(false);
      intro.remove();
      root.remove();
    },
  };
}
