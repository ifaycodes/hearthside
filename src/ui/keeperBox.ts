// Keeper_Box: a small box at the top centre of the viewport that shows Keeper
// speech, Guide taunts, "You have been favoured." and "Don't come back here."
// Holds no game rules. Each line is at most 200 characters and stays until
// replaced, cleared or the turn ends. Styles live in src/styles/overlays.css.
import { KEEPER_BOX } from './palette';

const SCROLL_IMAGE_URL = '/open_scroll.webp';

export const KEEPER_LINE_MAX = KEEPER_BOX.maxLineLength;

export interface KeeperBox {
  readonly element: HTMLElement;
  /** Container under the line for controls (input, buttons) that sit on the scroll. */
  readonly body: HTMLElement;
  /** Centres the scroll on screen (question screens) or returns it to the top. */
  setCentered(on: boolean): void;
  /** Shows one line, replacing the previous one. Returns the text shown. */
  say(line: string): string;
  /** Removes the current line and hides the box. */
  clear(): void;
  /** Current line, or an empty string. */
  text(): string;
  destroy(): void;
}

/** Limits a line to 200 characters, cutting at a word boundary when one exists. */
export function limitKeeperLine(line: string): string {
  const s = line.trim();
  if (s.length <= KEEPER_LINE_MAX) return s;
  const cut = s.slice(0, KEEPER_LINE_MAX);
  const space = cut.lastIndexOf(' ');
  return (space > KEEPER_LINE_MAX / 2 ? cut.slice(0, space) : cut).trimEnd();
}

export function createKeeperBox(parent: HTMLElement): KeeperBox {
  const doc = parent.ownerDocument;
  const el = doc.createElement('div');
  el.className = 'keeper-box';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.hidden = true;

  const p = doc.createElement('p');
  p.className = 'keeper-line';
  const body = doc.createElement('div');
  body.className = 'keeper-body';
  el.append(p, body);
  parent.append(el);

  // The tan box and rim show only if the scroll image fails to load.
  if (typeof Image !== 'undefined') {
    const probe = new Image();
    probe.onerror = () => el.classList.add('scroll-fallback');
    probe.src = SCROLL_IMAGE_URL;
  }

  return {
    element: el,
    body,
    setCentered(on: boolean): void {
      el.classList.toggle('keeper-box--centered', on);
    },
    say(line: string): string {
      const shown = limitKeeperLine(line);
      p.textContent = shown;
      el.hidden = shown.length === 0;
      return shown;
    },
    clear(): void {
      p.textContent = '';
      el.hidden = true;
      el.classList.remove('keeper-box--centered');
    },
    text(): string {
      return p.textContent ?? '';
    },
    destroy(): void {
      el.remove();
    },
  };
}
