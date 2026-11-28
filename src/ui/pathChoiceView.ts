// Help question, "Are you sure?" confirmation and Help_Offer prompt
// (Req 1.6, 4.1 to 4.5, 12.2, 12.4, 12.5). The Keeper speaks every question in
// the Keeper_Box; the panel holds only the buttons. The help question and the
// confirmation show the Closed_Gate_Image. Declining the confirmation returns to
// the help question because the rules move the phase back to `pathChoice`.
// Holds no game rules.
import {
  ALONE_AFTER_WRONG_LINES,
  CONFIRM_ALONE_LINES,
  HELP_OFFER_LINES,
  HELP_QUESTION_LINES,
} from '../data/guideLines';
import type { GameState } from '../rules';
import type { App } from './app';
import { showClosedGateImage } from './closedGateImage';
import type { ClosedGateImage } from './closedGateImage';
import { createKeeperBox } from './keeperBox';
import type { KeeperBox } from './keeperBox';

export interface PathChoiceViewOptions {
  app: Pick<App, 'dispatch' | 'getState' | 'subscribe'>;
  /** Overrides for the spoken lines. Each defaults to the first line in guideLines.ts. */
  lines?: Partial<{ help: string; confirm: string; offer: string; offerAlone: string }>;
  /** Keeper_Box to speak in. When omitted the view creates and owns one. */
  keeperBox?: KeeperBox;
  /** Show the Closed_Gate_Image behind the help question and confirmation. Default true. */
  showBackground?: boolean;
}

export interface PathChoiceView {
  readonly element: HTMLElement;
  destroy(): void;
}

type Mode = 'help' | 'confirm' | 'offer' | null;

export function modeFor(state: Pick<GameState, 'phase' | 'helpOfferPending'>): Mode {
  if (state.phase === 'pathChoice') return 'help';
  if (state.phase === 'confirmAlone') return 'confirm';
  if (state.phase === 'playing' && state.helpOfferPending) return 'offer';
  return null;
}

function button(label: string, onClick: () => void, secondary = false): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = secondary ? 'secondary choice' : 'choice';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

export function showPathChoiceView(root: HTMLElement, opts: PathChoiceViewOptions): PathChoiceView {
  const { app } = opts;
  const lines = opts.lines ?? {};
  const ownsBox = !opts.keeperBox;
  const keeper = opts.keeperBox ?? createKeeperBox(root);

  const panel = document.createElement('section');
  panel.className = 'keeper-controls path-choice';
  keeper.body.append(panel);

  let current: Mode | 'init' = 'init';
  let currentPath: GameState['path'] = null;
  let background: ClosedGateImage | null = null;

  function setBackground(on: boolean): void {
    if (opts.showBackground === false) return;
    if (on && !background) background = showClosedGateImage(root.ownerDocument.body);
    else if (!on && background) {
      background.destroy();
      background = null;
    }
  }

  function render(state: GameState): void {
    const mode = modeFor(state);
    if (mode === current && state.path === currentPath) return;
    current = mode;
    currentPath = state.path;
    panel.textContent = '';
    panel.hidden = mode === null;
    setBackground(mode === 'help' || mode === 'confirm');
    if (mode === null) {
      keeper.clear();
      return;
    }
    keeper.setCentered(mode !== 'offer');

    const row = document.createElement('div');
    row.className = 'choices';

    if (mode === 'help') {
      panel.setAttribute('aria-label', 'Help question');
      keeper.say(lines.help ?? HELP_QUESTION_LINES[0]);
      row.append(
        button('Yes, help me', () => app.dispatch({ type: 'choosePath', path: 'guide' })),
        button('No, I will go alone', () => app.dispatch({ type: 'choosePath', path: 'alone' }), true),
      );
    } else if (mode === 'confirm') {
      panel.setAttribute('aria-label', 'Are you sure?');
      keeper.say(lines.confirm ?? CONFIRM_ALONE_LINES[0]);
      row.append(
        button('No, go back', () => app.dispatch({ type: 'confirmAlone', confirmed: false }), true),
        button('Yes, alone', () => app.dispatch({ type: 'confirmAlone', confirmed: true })),
      );
    } else {
      panel.setAttribute('aria-label', 'Help offer');
      const alone = state.path === 'alone';
      const n = Math.max(0, state.helpOffersMade - 1);
      const intro = alone ? (lines.offerAlone ?? ALONE_AFTER_WRONG_LINES[n % ALONE_AFTER_WRONG_LINES.length]) : '';
      keeper.say([intro, lines.offer ?? HELP_OFFER_LINES[0]].filter(Boolean).join(' '));
      row.append(
        button('No', () => app.dispatch({ type: 'acceptHelpOffer', accepted: false }), true),
        button('Yes', () => app.dispatch({ type: 'acceptHelpOffer', accepted: true })),
      );
    }

    panel.append(row);
    row.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }

  const unsubscribe = app.subscribe((s) => render(s));
  render(app.getState());

  return {
    element: panel,
    destroy() {
      unsubscribe();
      setBackground(false);
      if (ownsBox) keeper.destroy();
      else keeper.clear();
      panel.remove();
    },
  };
}
