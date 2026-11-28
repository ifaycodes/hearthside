import { ASSET_MANIFEST, ASSET_TIMEOUT_MS } from '../render/assetManifest';
import { createVideoSequencer } from '../render/videoSequencer';
import type { VideoSequencer, VideoSequencerOptions } from '../render/videoSequencer';
import { ENDING_LINES, SWAP_VIDEO_LINE } from '../data/endingLines';
import { FULL_EFFECTS_MIN_WIDTH, clampBlur } from '../rules';
import type { EndingKind } from '../rules';
import type { CueName } from '../audio/engine';
import { randomSeed } from './app';
import type { ActionInput } from './app';
import { speakerLabel } from './dialogueView';

export const PLAY_AGAIN_LABEL = 'Play again';

/** Requested blur on the Basement_Image in all three endings. */
export const ENDING_BLUR_PX = 1.5;
/** Pause between the Sibling's line and the Guide's reply in the Swap_Ending. */
export const REPLY_GAP_MS = 1500;

export interface EndingViewOptions {
  /** Dispatches an action to the game. The play-again control sends `newGame`. */
  dispatch: (action: ActionInput) => unknown;
  /** Seed source for the new playthrough. */
  seed?: () => number;
  /**
   * Plays a synthesized cue. Called once per spoken beat:
   * `doneYet`, then `almostDone` (Swap) or `rustling` (Pulled).
   * Leave unset when the shell already plays the ending cues.
   */
  playCue?: (name: CueName) => void;
  /** Sequencer options (host, timers, video factory) for tests. */
  sequencer?: VideoSequencerOptions;
  /** Gap before the Swap reply. Defaults to REPLY_GAP_MS. */
  replyGapMs?: number;
}

export interface EndingView {
  readonly element: HTMLElement;
  /** Shows the sequence for one ending. Resolves when the screen is complete. */
  show(kind: EndingKind): Promise<void>;
  hide(): void;
  destroy(): void;
}

/** Blur in px for the Basement_Image: clampBlur, halved below 768 px wide. */
export function endingBlurPx(viewportWidth: number): number {
  const v = clampBlur(ENDING_BLUR_PX);
  return viewportWidth < FULL_EFFECTS_MIN_WIDTH ? v / 2 : v;
}

/**
 * Exit, Swap and Pulled ending sequences. Lines are on-screen text only.
 * Exit: white fade, Basement_Image, "Done yet?".
 * Swap: Gate_Reversed_Video, fade through black, Basement_Image, "Done yet?",
 *   then "Almost done" as glitchy text.
 * Pulled: Hands_Video, fade through black, Basement_Image, "Done yet?", and
 *   only the rustling cue answers. The Guide says nothing.
 * The view only draws. It never changes game state except through `newGame`.
 */
export function createEndingView(root: HTMLElement, options: EndingViewOptions): EndingView {
  const doc = root.ownerDocument;
  const win = doc.defaultView ?? window;
  const el = doc.createElement('section');
  el.className = 'ending-view';
  el.hidden = true;
  el.setAttribute('aria-live', 'polite');
  root.appendChild(el);

  let sequencer: VideoSequencer | null = null;
  let basement: HTMLElement | null = null;
  let token = 0;
  const pending = new Set<ReturnType<typeof setTimeout>>();

  const cue = (name: CueName): void => {
    try {
      options.playCue?.(name);
    } catch {
      // A failed cue never blocks the sequence.
    }
  };

  const wait = (ms: number): Promise<void> =>
    new Promise<void>((resolve) => {
      if (ms <= 0) return resolve();
      const t = setTimeout(() => {
        pending.delete(t);
        resolve();
      }, ms);
      pending.add(t);
    });

  function clearBasement(): void {
    basement?.remove();
    basement = null;
  }

  /** Full-screen Basement_Image with a CSS fallback if the file is missing. */
  function showBasement(): void {
    clearBasement();
    const entry = ASSET_MANIFEST.Basement_Image;
    const blur = `blur(${endingBlurPx(win.innerWidth)}px)`;
    const base = import.meta.env?.BASE_URL ?? '/';
    const holder = doc.createElement('div');
    holder.setAttribute('aria-hidden', 'true');
    holder.className = 'ending-basement';
    const fallback = entry.fallback.type === 'css' ? entry.fallback.css : '#090f12';
    const useFallback = (): void => {
      holder.replaceChildren();
      holder.className = 'ending-basement screen-fallback';
      holder.style.background = fallback;
      holder.style.filter = blur;
    };
    const img = doc.createElement('img');
    img.className = 'screen-image';
    img.alt = '';
    img.style.filter = blur;
    const timer = setTimeout(useFallback, ASSET_TIMEOUT_MS);
    img.onload = () => clearTimeout(timer);
    img.onerror = () => {
      clearTimeout(timer);
      useFallback();
    };
    img.src = `${base}${entry.file}`;
    holder.appendChild(img);
    doc.body.appendChild(holder);
    basement = holder;
  }

  function addLine(speaker: string, text: string, glitch = false): void {
    const p = doc.createElement('p');
    p.className = `ending-line ending-${speaker}`;

    const who = speaker === 'guide' ? 'Player' : speakerLabel(speaker as 'sibling' | 'player');
    if(who) {
      const tag = doc.createElement('span');
      tag.className = 'ending-speaker';
      tag.textContent = `${who}: `;
      p.append(tag, ' ');
    }
    
    const word = doc.createElement('span');
    word.textContent = text;
    if (glitch) {
      word.classList.add('glitch-text');
      word.dataset.text = text;
    }
    p.append(word);
    el.appendChild(p);
  }

  function showVideoLine(text: string): () => void {
    const p = doc.createElement('p');
    p.className = 'video-line';
    p.setAttribute('role', 'status');
    p.textContent = text;
    doc.body.appendChild(p);
    return () => p.remove();
  }

  function addPlayAgain(): void {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'play-again';
    btn.textContent = PLAY_AGAIN_LABEL;
    btn.addEventListener('click', () => {
      // Tear everything down so no ending state survives into the next playthrough.
      reset();
      options.dispatch({ type: 'newGame', seed: (options.seed ?? randomSeed)() });
    });
    el.appendChild(btn);
    btn.focus();
  }

  function reset(): void {
    token++;
    for (const t of pending) clearTimeout(t);
    pending.clear();
    sequencer?.destroy();
    sequencer = null;
    clearBasement();
    el.hidden = true;
    el.replaceChildren();
    delete el.dataset.ending;
  }

  async function show(kind: EndingKind): Promise<void> {
    reset();
    const mine = token;
    const alive = (): boolean => mine === token;
    el.dataset.ending = kind;
    const script = ENDING_LINES[kind];
    const seq = createVideoSequencer(options.sequencer);
    sequencer = seq;

    try {
      if (kind === 'exit') {
        await seq.whiteFadeIn();
        if (!alive()) return;
        showBasement();
        await seq.whiteFadeOut();
      
      } else if (kind === 'pulled') {
        const r = await seq.play('Hands_Video');
        if (!alive()) return;
        if (r.status !== 'ended') await seq.fadeThroughBlack(showBasement);
      } else {
        const hideline = showVideoLine(SWAP_VIDEO_LINE);
        await seq.play('Gate_Reversed_Video');
        hideline();
        if (!alive()) return;
        await seq.fadeThroughBlack(showBasement);
      }
    } catch {
      // Sequencing never throws; if it does, still reach the ending text.
      if (alive()) showBasement();
    }
    if (!alive()) return;

    el.hidden = false;
    const lines = script.lines as readonly { speaker: string; text: string; glitch?: boolean }[];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (i > 0) {
        await wait(options.replyGapMs ?? REPLY_GAP_MS);
        if (!alive()) return;
      }
      if (line.speaker === 'sibling') cue('doneYet');
      else if (line.speaker === 'guide') cue('almostDone');
      else if (line.speaker === 'sound') cue('rustling');
      if (line.text !== '') addLine(line.speaker, line.text, line.glitch === true);
    }
    addPlayAgain();
  }

  return {
    element: el,
    show,
    hide: reset,
    destroy() {
      reset();
      el.remove();
    },
  };
}
