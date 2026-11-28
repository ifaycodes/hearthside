import { clampBlur } from '../rules';

export type DialogueSpeaker = 'player' | 'sibling' | 'guide' | 'keeper' | 'narration';

export interface DialogueLine {
  speaker?: DialogueSpeaker;
  text: string;
}

export interface DialogueOptions {
  lines: readonly (string | DialogueLine)[];
  /** Called once when the last line is advanced past, or when Skip is used. */
  onDone: () => void;
  /** Show a Skip button on every line. Default true. */
  skippable?: boolean;
  /** Accessible name for the region. */
  label?: string;
  /** Extra class on the section element. */
  className?: string;
  /** Label of the advance button on the last line. Default "Begin". */
  lastLabel?: string;
  /** Full-screen still behind the dialogue. Blur goes through clampBlur. */
  background?: DialogueBackground;
  /**
   * Chat mode (Opening): lines build up as bubbles, Sibling left and Player right,
   * narration centred, older lines scroll up. Skip moves to the top right.
   */
  chat?: boolean;
  /** Chat mode: show the backdrop alone this long, then fade the dialogue in. Default 0. */
  introDelayMs?: number;
}

/** Fade-in time of the dialogue after the intro delay. */
export const CHAT_FADE_MS = 800;

/** Small role label shown on a chat bubble. Roles, not names. */
export function speakerLabel(speaker: DialogueSpeaker | undefined): string | null {
  if (speaker === 'sibling') return 'Sibling';
  if (speaker === 'player') return 'Player';
  return null;
}

export interface DialogueBackground {
  /** File name under the site base, e.g. "basement.webp". */
  file: string;
  /** Requested blur in px. Clamped to the Blur_Limit. Default 0. */
  blurPx?: number;
}

export interface DialogueHandle {
  /** Element holding the view. Callers may add decoration before the text box. */
  element: HTMLElement;
  /** Stage element, for decoration (art) placed above the text box. */
  stage: HTMLElement;
  destroy(): void;
}

/** Full-screen image with a CSS fallback when the file is missing. */
function createBackdrop(bg: DialogueBackground): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'dialogue-backdrop';
  wrap.setAttribute('aria-hidden', 'true');
  const fallback = document.createElement('div');
  fallback.className = 'screen-fallback';
  wrap.append(fallback);

  const base = import.meta.env?.BASE_URL ?? '/';
  const img = document.createElement('img');
  img.className = 'screen-image';
  img.alt = '';
  img.style.setProperty('--stage-blur', `${clampBlur(bg.blurPx ?? 0)}px`);
  img.addEventListener('load', () => fallback.remove());
  img.addEventListener('error', () => {
    console.warn(`Asset ${bg.file} failed to load; using fallback.`);
    img.remove();
  });
  img.src = `${base}${bg.file}`;
  wrap.append(img);
  return wrap;
}

/**
 * Shows lines one at a time in a text box with a Next control and an optional
 * Skip control. Shared by the Opening, the Guide and Keeper lines and the
 * endings. Lines swap synchronously.
 */
export function mountDialogue(root: HTMLElement, opts: DialogueOptions): DialogueHandle {
  const lines = opts.lines.map((l): DialogueLine => (typeof l === 'string' ? { text: l } : l));
  const skippable = opts.skippable !== false;
  const chat = opts.chat === true;
  let index = 0;
  let finished = false;

  function finish(): void {
    if (finished) return;
    finished = true;
    opts.onDone();
  }

  const scene = document.createElement('section');
  scene.className = `dialogue-view ${opts.className ?? ''}`.trim();
  scene.setAttribute('aria-label', opts.label ?? 'Dialogue');

  const stage = document.createElement('div');
  stage.className = 'dialogue-stage';

  const textBox = document.createElement('div');
  textBox.className = chat ? 'dialogue-textbox chat-log' : 'dialogue-textbox panel';
  const lineEl = document.createElement('p');
  lineEl.className = 'dialogue-line';
  lineEl.setAttribute('aria-live', 'polite');
  if (chat) {
    stage.classList.add('chat-stage');
    textBox.setAttribute('role', 'log');
    textBox.setAttribute('aria-live', 'polite');
    stage.append(textBox);
  } else {
    textBox.append(lineEl);
    stage.append(textBox);
  }

  const advanceBtn = document.createElement('button');
  advanceBtn.type = 'button';
  advanceBtn.className = 'advance-button';

  const controls = document.createElement('div');
  controls.className = 'scene-controls';
  controls.append(advanceBtn);

  let skipSlot: HTMLButtonElement | null = null;
  if (skippable) {
    const skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = chat ? 'secondary skip-button chat-skip' : 'secondary skip-button';
    skipBtn.textContent = 'Skip';
    skipBtn.addEventListener('click', finish);
    // In chat mode Skip sits at the top right of the screen; only Next stays below.
    if (chat) skipSlot = skipBtn;
    else controls.append(skipBtn);
  }

  function appendBubble(line: DialogueLine): void {
    const label = speakerLabel(line.speaker);
    const row = document.createElement('div');
    if (line.speaker === 'narration') {
      row.className = 'chat-row chat-narration-row';
      const p = document.createElement('p');
      p.className = 'chat-narration font-chat';
      p.textContent = line.text;
      row.append(p);
    } else {
      row.className = `chat-row chat-${line.speaker === 'player' ? 'player' : 'sibling'}`;
      if (label) {
        const tag = document.createElement('span');
        tag.className = 'chat-label';
        tag.textContent = label;
        row.append(tag);
      }
      const p = document.createElement('p');
      p.className = 'chat-bubble font-chat';
      p.textContent = line.text;
      row.append(p);
    }
    textBox.append(row);
    textBox.scrollTop = textBox.scrollHeight;
  }

  function render(): void {
    const line = lines[index];
    if (chat) {
      if (line) appendBubble(line);
      advanceBtn.textContent = index >= lines.length - 1 ? (opts.lastLabel ?? 'Begin') : 'Next';
      return;
    }
    // Exactly one line is visible at a time.
    lineEl.textContent = line ? line.text : '';
    lineEl.dataset.speaker = line?.speaker ?? '';
    advanceBtn.textContent = index >= lines.length - 1 ? (opts.lastLabel ?? 'Begin') : 'Next';
  }

  advanceBtn.addEventListener('click', () => {
    if (index >= lines.length - 1) {
      finish();
      return;
    }
    index += 1;
    render();
  });

  render();
  scene.append(stage, controls);
  if (skipSlot) scene.append(skipSlot);

  // Chat intro: the backdrop shows alone, then the dialogue fades in with one opacity change.
  let introTimer: ReturnType<typeof setTimeout> | null = null;
  const introDelay = chat ? (opts.introDelayMs ?? 0) : 0;
  if (introDelay > 0) {
    scene.style.setProperty('--chat-fade', `${CHAT_FADE_MS}ms`);
    scene.classList.add('chat-intro');
    introTimer = setTimeout(() => {
      introTimer = null;
      scene.classList.add('chat-visible');
      advanceBtn.focus();
    }, introDelay);
  }

  let backdrop: HTMLElement | null = null;
  if (opts.background) {
    backdrop = createBackdrop(opts.background);
    root.append(backdrop);
    scene.classList.add('has-backdrop');
    scene.style.position = 'relative';
    scene.style.zIndex = '30';
  }
  root.append(scene);
  if (introDelay <= 0) advanceBtn.focus();

  return {
    element: scene,
    stage,
    destroy() {
      finished = true;
      if (introTimer !== null) clearTimeout(introTimer);
      backdrop?.remove();
      scene.remove();
    },
  };
}
