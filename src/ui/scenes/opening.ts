import '../../styles/opening.css';
import { OPENING_SCRIPT } from '../../data/openingLines';
import { mountDialogue } from '../dialogueView';
import type { DialogueLine } from '../dialogueView';

/** Requested blur behind the Opening dialogue; clampBlur limits it. */
export const OPENING_BLUR_PX = 1.5;
/** The basement shows alone this long before the dialogue fades in. */
export const OPENING_INTRO_MS = 1500;

export interface OpeningOptions {
  /**
   * Ends the Opening and moves to the closed-gate screen.
   * Skip and the Play control on the last line both end here, once.
   */
  onDone: () => void;
  lines?: readonly (string | DialogueLine)[];
}

/**
 * Renders the Opening (attic) into `root`: a chat between the Sibling (left) and
 * the Player (right) over the blurred Basement_Image. Skip sits at the top right;
 * Next (Play on the last line) sits below the modal.
 */
export function showOpening(root: HTMLElement, opts: OpeningOptions): void {
  root.textContent = '';
  mountDialogue(root, {
    lines: opts.lines ?? OPENING_SCRIPT,
    onDone: opts.onDone,
    skippable: true,
    label: 'Opening',
    className: 'opening-scene',
    lastLabel: 'Play',
    chat: true,
    introDelayMs: OPENING_INTRO_MS,
    background: { file: 'basement.webp', blurPx: OPENING_BLUR_PX },
  });
}
