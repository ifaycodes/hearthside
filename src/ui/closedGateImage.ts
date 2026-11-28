// Closed_Gate_Image backdrop for the closed-gate screens (Req 1.6, 3.1).
// Draws public/closed_gate_frontview.webp full screen with a blur that goes
// through clampBlur. A missing or undecodable file uses the manifest fallback
// with one console warning. Holds no game rules.
import { FULL_EFFECTS_MIN_WIDTH, clampBlur } from '../rules';
import { ASSET_MANIFEST } from '../render/assetManifest';

/** Requested blur in px. clampBlur limits it to the Blur_Limit. */
export const CLOSED_GATE_BLUR_PX = 1.5;

export interface ClosedGateImage {
  readonly element: HTMLElement;
  destroy(): void;
}

/** CSS blur in px: clampBlur, halved below 768 px wide. */
export function closedGateBlurPx(viewportWidth: number): number {
  const v = clampBlur(CLOSED_GATE_BLUR_PX);
  return viewportWidth < FULL_EFFECTS_MIN_WIDTH ? v / 2 : v;
}

export function showClosedGateImage(
  parent: HTMLElement,
  opts: { baseUrl?: string; viewportWidth?: number; warn?: (m: string) => void } = {},
): ClosedGateImage {
  const doc = parent.ownerDocument;
  const entry = ASSET_MANIFEST.Closed_Gate_Image;
  const base = opts.baseUrl ?? import.meta.env?.BASE_URL ?? '/';
  const warn = opts.warn ?? ((m: string) => console.warn(m));
  const blur = closedGateBlurPx(opts.viewportWidth ?? doc.defaultView?.innerWidth ?? FULL_EFFECTS_MIN_WIDTH);

  const wrap = doc.createElement('div');
  wrap.className = 'closed-gate-image';
  wrap.setAttribute('aria-hidden', 'true');

  const fallback = doc.createElement('div');
  fallback.className = 'screen-fallback';
  if (entry.fallback.type === 'css') fallback.style.background = entry.fallback.css;
  fallback.style.filter = `blur(${blur}px)`;

  const img = doc.createElement('img');
  img.className = 'screen-image';
  img.alt = '';
  img.decoding = 'async';
  img.style.filter = `blur(${blur}px)`;
  let failed = false;
  img.addEventListener('error', () => {
    if (failed) return;
    failed = true;
    warn(`[assets] Closed_Gate_Image (${entry.file}) could not be loaded; using fallback.`);
    img.remove();
    wrap.append(fallback);
  });
  img.src = `${base}${entry.file}`;

  wrap.append(img);
  parent.prepend(wrap);

  return {
    element: wrap,
    destroy() {
      wrap.remove();
    },
  };
}
