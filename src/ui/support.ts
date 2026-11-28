/**
 * Browser feature check (Req 1.10). Web Audio is not required here: a missing
 * or blocked audio context is handled on the first screen as "sound unavailable".
 */
export interface SupportResult {
  supported: boolean;
  missing: string[];
}

export function checkSupport(win: Window = window): SupportResult {
  const missing: string[] = [];
  const doc = win.document;
  const g = win as unknown as Record<string, unknown>;

  const need = (name: string, ok: boolean): void => {
    if (!ok) missing.push(name);
  };

  need('Promise', typeof g.Promise === 'function');
  need('Map', typeof g.Map === 'function');
  need('requestAnimationFrame', typeof win.requestAnimationFrame === 'function');
  need('matchMedia', typeof win.matchMedia === 'function');
  need('classList', !!doc.documentElement && 'classList' in doc.documentElement);
  need('SVG', !!doc.createElementNS && typeof SVGElement !== 'undefined');
  need(
    'CSS custom properties',
    typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('color', 'var(--x)'),
  );

  return { supported: missing.length === 0, missing };
}

/** Replaces the page content with the unsupported-browser message. */
export function showUnsupported(root: HTMLElement, missing: string[]): void {
  root.textContent = '';
  const box = document.createElement('div');
  box.className = 'unsupported';
  box.setAttribute('role', 'alert');

  const h = document.createElement('h1');
  h.textContent = 'This browser is not supported';
  const p = document.createElement('p');
  p.textContent =
    'Hearthside Hollow needs a current version of Chrome, Firefox, Edge, or Safari. ' +
    'Please open this page in one of those browsers.';
  box.append(h, p);

  if (missing.length > 0) {
    const small = document.createElement('p');
    small.className = 'unsupported-detail';
    small.textContent = 'Missing: ' + missing.join(', ');
    box.append(small);
  }
  root.append(box);
}
