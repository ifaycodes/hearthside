// Stake picker (Req 3.1, 3.2, 3.3, 3.4, 3.6). Shows the Closed_Gate_Image, the
// Keeper greeting and then "Pick a number. Test your luck (1 to 5)" in the Keeper_Box, with a
// number field for 1 to 5. It never says what the number does. Out-of-range
// input shows an inline message and the question stays open. Holds no game rules.
import { STAKE_MAX, STAKE_MIN } from '../rules';
import { KEEPER_GREETING_LINES, PICK_NUMBER_LINE } from '../data/guideLines';
import type { App } from './app';
import { showClosedGateImage } from './closedGateImage';
import { createKeeperBox } from './keeperBox';
import type { KeeperBox } from './keeperBox';

export const STAKE_INVALID_TEXT = `Please pick a whole number from ${STAKE_MIN} to ${STAKE_MAX}.`;

/** Pause between the greeting and the question. */
export const GREETING_PAUSE_MS = 1100;

export interface StakeViewOptions {
  app: Pick<App, 'dispatch'>;
  /** Ignored. The Keeper greeting and "Pick a number. Test your luck (1 to 5)" come from guideLines.ts. */
  line?: string;
  /** Keeper_Box to speak in. When omitted the view creates and owns one. */
  keeperBox?: KeeperBox;
  /** Show the Closed_Gate_Image behind the screen. Default true. */
  showBackground?: boolean;
  /** Delay between greeting and question. Default GREETING_PAUSE_MS; 0 asks at once. */
  greetingPauseMs?: number;
}

export interface StakeView {
  readonly element: HTMLElement;
  destroy(): void;
}

/** Returns the Stake for `raw`, or null when it is not a whole number in range. */
export function parseStake(raw: string): number | null {
  const t = raw.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= STAKE_MIN && n <= STAKE_MAX ? n : null;
}

export function showStakeView(root: HTMLElement, opts: StakeViewOptions): StakeView {
  const background = opts.showBackground === false ? null : showClosedGateImage(root.ownerDocument.body);
  root.textContent = '';
  const ownsBox = !opts.keeperBox;
  const keeper = opts.keeperBox ?? createKeeperBox(root);

  const panel = document.createElement('section');
  panel.className = 'keeper-controls stake-view';
  panel.setAttribute('aria-label', 'Pick a number');

  const form = document.createElement('form');
  form.className = 'stake-form';
  form.noValidate = true;
  form.hidden = true;

  const label = document.createElement('label');
  label.htmlFor = 'stake-input';
  label.className = 'sr-only';
  label.textContent = `Your number (${STAKE_MIN} to ${STAKE_MAX})`;

  const input = document.createElement('input');
  input.id = 'stake-input';
  input.className = 'stake-input';
  input.type = 'text';
  input.inputMode = 'numeric';
  input.autocomplete = 'off';
  input.maxLength = 3;
  input.setAttribute('aria-describedby', 'stake-message');

  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.className = 'stake-submit';
  submit.textContent = 'Enter';

  const message = document.createElement('p');
  message.id = 'stake-message';
  message.className = 'inline-message stake-message';
  message.setAttribute('role', 'alert');

  const showInvalid = (): void => {
    message.textContent = STAKE_INVALID_TEXT;
    input.setAttribute('aria-invalid', 'true');
    input.focus({ preventScroll: true });
  };

  input.addEventListener('input', () => {
    message.textContent = '';
    input.removeAttribute('aria-invalid');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = parseStake(input.value);
    if (value === null) {
      showInvalid();
      return;
    }
    const result = opts.app.dispatch({ type: 'pickStake', value });
    if (!result.ok) showInvalid();
  });

  form.append(label, input, submit);
  panel.append(form, message);
  keeper.body.append(panel);
  keeper.setCentered(true);

  // Keeper greets first, then asks for the number. The field appears with the question.
  const ask = (): void => {
    keeper.say(`${KEEPER_GREETING_LINES[0]}\n${PICK_NUMBER_LINE}`);
    form.hidden = false;
    input.focus({ preventScroll: true });
  };
  const pause = opts.greetingPauseMs ?? GREETING_PAUSE_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  if (pause <= 0) ask();
  else timer = setTimeout(ask, pause);

  return {
    element: panel,
    destroy() {
      if (timer !== undefined) clearTimeout(timer);
      // A shared box is left alone: the next view (help question) has already
      // spoken in it by the time the Stake view is destroyed.
      if (ownsBox) keeper.destroy();
      background?.destroy();
      panel.remove();
    },
  };
}
