// Demo_Shortcut: hidden key combination opening a five-item jump menu.
// The combination is not written in any in-game text (Req 14.1). The menu is
// styled inline so it adds no visible control to any normal screen.
import { buildDemoState, DEMO_TARGETS } from '../rules';
import type { DemoTarget } from '../rules';
import type { App } from '../ui/app';

const LABELS: Record<DemoTarget, string> = {
  openingChoices: 'Opening choices',
  highDrift: 'High Drift',
  exitEnding: 'Exit ending',
  swapEnding: 'Swap ending',
  pulledEnding: 'Pulled ending',
};

export interface DemoShortcutOptions {
  /** Called before a jump loads, e.g. to build the board when still on an early screen. */
  prepare?: () => void;
  now?: () => number;
  seed?: () => number;
}

/** True for Ctrl+Shift+Alt+H. */
export function isDemoCombo(e: Pick<KeyboardEvent, 'ctrlKey' | 'shiftKey' | 'altKey' | 'code'>): boolean {
  return e.ctrlKey && e.shiftKey && e.altKey && e.code === 'KeyH';
}

/** Installs the shortcut. Returns a function that removes it. */
export function installDemoShortcut(app: App, options: DemoShortcutOptions = {}): () => void {
  const now = options.now ?? (() => performance.now());
  const seed = options.seed ?? (() => (Math.random() * 0x100000000) >>> 0);
  let menu: HTMLElement | null = null;
  let previousFocus: Element | null = null;

  function close(): void {
    menu?.remove();
    menu = null;
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
    previousFocus = null;
  }

  function showError(message: string): void {
    const err = menu?.querySelector<HTMLElement>('[data-demo-error]');
    if (err) err.textContent = message;
  }

  function jump(target: DemoTarget): void {
    // Build first. A failure leaves the state and scene untouched (Req 14.7).
    let result;
    try {
      result = buildDemoState(target, seed(), now(), app.getState().assistMode);
    } catch {
      result = { ok: false as const, reason: 'Jump failed.' };
    }
    if (!result.ok) {
      showError(`Jump failed: ${result.reason}`);
      return;
    }
    try {
      options.prepare?.();
      close();
      app.load(result.state, result.events);
    } catch {
      showError('Jump failed.');
    }
  }

  function open(): void {
    if (menu) return;
    previousFocus = document.activeElement;
    const box = document.createElement('div');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Jump menu');
    box.style.cssText =
      'position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.6);';
    const panel = document.createElement('div');
    panel.style.cssText =
      'background:#fff8e8;color:#222;padding:1rem;border:2px solid #222;display:flex;flex-direction:column;gap:0.5rem;min-width:16rem;';
    for (const t of DEMO_TARGETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = LABELS[t];
      b.addEventListener('click', () => jump(t));
      panel.append(b);
    }
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', close);
    const err = document.createElement('p');
    err.setAttribute('data-demo-error', '');
    err.setAttribute('role', 'alert');
    err.style.margin = '0';
    panel.append(err, cancel);
    box.append(panel);
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    });
    document.body.append(box);
    menu = box;
    panel.querySelector('button')?.focus();
  }

  const onKey = (e: KeyboardEvent): void => {
    if (!isDemoCombo(e)) return;
    e.preventDefault();
    if (menu) close();
    else open();
  };
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('keydown', onKey);
    close();
  };
}
