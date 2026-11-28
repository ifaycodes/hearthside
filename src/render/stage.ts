/**
 * Stage: the DOM scene. Layers back to front: Backdrop (static image over a CSS
 * fallback scene), Token, Portal_Overlay, Fog.
 *
 * The Stage only draws. It reads values given to it and never changes game
 * state. Every DOM write is wrapped so a rendering fault cannot reach the game.
 * All blur goes through `clampBlur`. Layout values come from `layout.ts`,
 * file names and fallbacks from `assetManifest.ts`, effect math from `rules`.
 */

import { ASSET_MANIFEST, type AssetName, type AssetStore } from './assetManifest';
import {
  MOVE_ARC,
  MOVE_MS_PER_STONE,
  PORTAL_OVERLAY_COLOR,
  PORTAL_REGION,
  STAGE_ASPECT,
  STAGE_WIDTH_CSS,
  STONE_POSITIONS,
  TOKEN_HEIGHT,
  stonePosition,
  stoneScale,
} from './layout';
import {
  FULL_EFFECTS_MIN_WIDTH,
  clampBlur,
  fogOpacity,
  portalOverlayOpacity,
  tokenOffset,
  type TokenDriftSide,
} from '../rules/effects';

/** Transition lengths in ms. */
export const TOKEN_OFFSET_MS = 500;
export const FOG_FADE_MS = 1200;
export const PORTAL_FADE_MS = 600;
export const BLUR_FADE_MS = 250;

const EASE = 'ease-in-out';
const PORTAL_GLOW_COLOR = '#99bfb1';
const STONE_COLOR = '#a5a391';

export interface StageView {
  /** Current step 0..13. */
  step: number;
  drift: number;
  side: TokenDriftSide | null;
  ghostInfluence: number;
}

export interface StageOptions {
  /** Optional asset store; entries that used their fallback are drawn as fallbacks. */
  assets?: Pick<AssetStore, 'get'>;
  /** Base URL for files in `public/`. */
  baseUrl?: string;
  /** Viewport width source, for the narrow-screen blur halving. */
  viewportWidth?: () => number;
  /** Called once with any render error. Defaults to console.warn. */
  onError?: (error: unknown) => void;
}

export interface Stage {
  /** Outer element: 16:9, letterboxed. Other modules may apply effects to it. */
  readonly root: HTMLElement;
  /** Inner element that holds the four layers and carries the stage blur. */
  readonly scene: HTMLElement;
  readonly token: HTMLElement;
  readonly portalOverlay: HTMLElement;
  readonly fog: HTMLElement;
  mount(parent: HTMLElement): void;
  /** Draw the view. The Token walks through each intermediate stone. */
  render(view: StageView): void;
  /** Request a blur in px. Clamped, and halved on narrow screens. 0 clears it. */
  setBlur(px: number): void;
  destroy(): void;
}

/** CSS blur value in px for a request: clampBlur, halved below 768 px wide. */
export function blurPx(requested: number, viewportWidth: number): number {
  const v = clampBlur(requested);
  return viewportWidth < FULL_EFFECTS_MIN_WIDTH ? v / 2 : v;
}

/** Token position in stage fractions for a step and drift offset. */
export function tokenTarget(step: number, offset: number): { x: number; y: number } {
  const p = stonePosition(step);
  return { x: p.x, y: p.y + offset };
}

/** Steps visited when moving from one step to another, excluding the start. */
export function stonePath(from: number, to: number): number[] {
  const a = Math.max(0, Math.min(STONE_POSITIONS.length - 1, Math.trunc(from)));
  const b = Math.max(0, Math.min(STONE_POSITIONS.length - 1, Math.trunc(to)));
  const out: number[] = [];
  const dir = b >= a ? 1 : -1;
  for (let s = a + dir; dir > 0 ? s <= b : s >= b; s += dir) out.push(s);
  return out;
}

const pct = (v: number): string => `${(v * 100).toFixed(3)}%`;

function css(el: HTMLElement, style: Partial<CSSStyleDeclaration>): void {
  Object.assign(el.style, style);
}

function layer(name: string, z: number): HTMLElement {
  const el = document.createElement('div');
  el.dataset.layer = name;
  css(el, { position: 'absolute', inset: '0', zIndex: String(z), pointerEvents: 'none' });
  return el;
}

/** CSS gradient fallback scene: sky, dark side bands, gate block, 13 stones, portal glow. */
function buildFallbackScene(): HTMLElement {
  const scene = layer('fallback-scene', 0);
  scene.setAttribute('aria-hidden', 'true');
  css(scene, {
    background: `linear-gradient(90deg, #090f12 0%, rgba(9,15,18,0) 18%, rgba(9,15,18,0) 82%, #090f12 100%), ${ASSET_MANIFEST.Backdrop_Image.fallback.type === 'css' ? ASSET_MANIFEST.Backdrop_Image.fallback.css : '#162123'}`,
  });

  // Start gate block.
  const start = stonePosition(0);
  const gate = document.createElement('div');
  css(gate, {
    position: 'absolute',
    left: pct(start.x - 0.04),
    top: pct(start.y - 0.34),
    width: pct(0.08),
    height: pct(0.36),
    background: 'linear-gradient(180deg, #273739, #090f12)',
  });
  scene.appendChild(gate);

  // Stones 1..13 as flat ellipses under each Token foot position.
  for (let i = 1; i < STONE_POSITIONS.length; i++) {
    const p = STONE_POSITIONS[i];
    const stone = document.createElement('div');
    stone.dataset.stone = String(i);
    const w = 0.04;
    const h = 0.02 * STAGE_ASPECT; // as a fraction of stage width, keeps the ellipse flat on 16:9
    css(stone, {
      position: 'absolute',
      left: pct(p.x - w / 2),
      top: pct(p.y - 0.01),
      width: pct(w),
      height: pct(h / STAGE_ASPECT),
      borderRadius: '50%',
      background: STONE_COLOR,
      opacity: '0.85',
    });
    scene.appendChild(stone);
  }

  // Radial portal glow at the Portal_Overlay region.
  const r = PORTAL_REGION.radius;
  const glow = document.createElement('div');
  css(glow, {
    position: 'absolute',
    left: pct(PORTAL_REGION.x - r),
    top: pct(PORTAL_REGION.y - r * STAGE_ASPECT),
    width: pct(r * 2),
    height: pct(r * 2 * STAGE_ASPECT),
    background: `radial-gradient(circle at center, ${PORTAL_GLOW_COLOR} 0%, rgba(153,191,177,0) 70%)`,
  });
  scene.appendChild(glow);
  return scene;
}

export function createStage(options: StageOptions = {}): Stage {
  const base = options.baseUrl ?? import.meta.env?.BASE_URL ?? '/';
  const viewportWidth = options.viewportWidth ?? (() => (typeof window === 'undefined' ? 1024 : window.innerWidth));
  let warned = false;
  const onError =
    options.onError ??
    ((e: unknown) => {
      if (!warned) {
        warned = true;
        console.warn('[stage] render error', e);
      }
    });
  const safe = (fn: () => void): void => {
    try {
      fn();
    } catch (e) {
      try {
        onError(e);
      } catch {
        /* never throw out of the renderer */
      }
    }
  };
  const usesFallback = (name: AssetName): boolean => options.assets?.get(name)?.usedFallback === true;
  const url = (name: AssetName): string => `${base}${ASSET_MANIFEST[name].file}`;

  const root = document.createElement('div');
  root.dataset.stage = '';
  css(root, {
    position: 'relative',
    width: STAGE_WIDTH_CSS,
    aspectRatio: '16 / 9',
    margin: '0 auto',
    overflow: 'hidden',
    background: '#090f12',
  });
  const scene = document.createElement('div');
  css(scene, { position: 'absolute', inset: '0', transition: `filter ${BLUR_FADE_MS}ms ${EASE}` });
  root.appendChild(scene);

  // z0 Backdrop: CSS fallback scene always underneath, video on top when usable.
  const backdropLayer = layer('backdrop', 0);
  const fallbackScene = buildFallbackScene();
  backdropLayer.appendChild(fallbackScene);
  safe(() => {
    if (usesFallback('Backdrop_Image')) return;
    const img = document.createElement('img');
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    css(img, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' });
    img.addEventListener('error', () => {
      img.style.display = 'none';
    });
    img.src = url('Backdrop_Image');
    backdropLayer.appendChild(img);
  });
  scene.appendChild(backdropLayer);

  // z1 Token: wrapper is positioned at the feet; the image or SVG fills it.
  const token = layer('token', 1);
  css(token, { inset: 'auto', left: '0', top: '0', width: '0', height: '0' });
  const tokenBody = document.createElement('div');
  const tokenH = TOKEN_HEIGHT;
  css(tokenBody, {
    position: 'absolute',
    left: '0',
    top: '0',
    height: `${tokenH * 100}cqh`,
    transform: 'translate(-50%, -100%)',
  });
  token.appendChild(tokenBody);
  scene.appendChild(token);

  // z2 Portal_Overlay: dark radial scrim over the portal region.
  const portalOverlay = layer('portal-overlay', 2);
  {
    const r = PORTAL_REGION.radius;
    css(portalOverlay, {
      inset: 'auto',
      left: pct(PORTAL_REGION.x - r),
      top: pct(PORTAL_REGION.y - r * STAGE_ASPECT),
      width: pct(r * 2),
      height: pct(r * 2 * STAGE_ASPECT),
      background: `radial-gradient(circle at center, ${PORTAL_OVERLAY_COLOR} 0%, ${PORTAL_OVERLAY_COLOR} 55%, rgba(9,15,18,0) 100%)`,
      opacity: '0',
      transition: `opacity ${PORTAL_FADE_MS}ms ${EASE}`,
    });
  }
  scene.appendChild(portalOverlay);

  // z3 Fog: full frame image, CSS fallback gradient when the file is unusable.
  const fog = layer('fog', 3);
  css(fog, { opacity: '0', transition: `opacity ${FOG_FADE_MS}ms ${EASE}` });
  const applyFogFallback = (): void => {
    const f = ASSET_MANIFEST.Fog.fallback;
    fog.replaceChildren();
    if (f.type === 'css') css(fog, { background: f.css });
  };
  if (usesFallback('Fog')) {
    applyFogFallback();
  } else {
    const img = document.createElement('img');
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    css(img, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' });
    img.addEventListener('error', applyFogFallback);
    img.src = url('Fog');
    fog.appendChild(img);
  }
  scene.appendChild(fog);

  // Token art: image, or inline SVG fallback.
  const applyTokenFallback = (): void => {
    const f = ASSET_MANIFEST.Token.fallback;
    tokenBody.replaceChildren();
    if (f.type === 'svg') {
      tokenBody.innerHTML = f.markup;
      const svg = tokenBody.querySelector('svg');
      if (svg) css(svg as unknown as HTMLElement, { height: '100%', width: 'auto', display: 'block' });
    }
  };
  if (usesFallback('Token')) {
    applyTokenFallback();
  } else {
    const img = document.createElement('img');
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    css(img, { height: '100%', width: 'auto', display: 'block' });
    img.addEventListener('error', applyTokenFallback);
    img.src = url('Token');
    tokenBody.appendChild(img);
  }
  // Container query units need a container; the scene is one.
  css(scene, { containerType: 'size' } as Partial<CSSStyleDeclaration>);

  // ---- Token movement ----
  let shownStep: number | null = null;
  let shownOffset = 0;
  let timers: ReturnType<typeof setTimeout>[] = [];
  let arcAnim: Animation | null = null;

  const placeToken = (step: number, offset: number, leftMs: number, topMs: number): void => {
    const t = tokenTarget(step, offset);
    css(tokenBody, { height: `calc(${TOKEN_HEIGHT * stoneScale(step) * 100}cqh)`, transition: `height ${leftMs}ms ${EASE}` });
    css(token, {
      transition: `left ${leftMs}ms ${EASE}, top ${topMs}ms ${EASE}`,
      left: pct(t.x),
      top: pct(t.y),
    });
  };

  const arc = (ms: number): void => {
    if (typeof tokenBody.animate !== 'function') return;
    arcAnim?.cancel();
    const lift = `${-MOVE_ARC * 100}cqh`;
    arcAnim = tokenBody.animate(
      [
        { transform: 'translate(-50%, -100%)' },
        { transform: `translate(-50%, calc(-100% + ${lift}))`, offset: 0.5 },
        { transform: 'translate(-50%, -100%)' },
      ],
      { duration: ms, easing: EASE },
    );
  };

  const moveTo = (view: StageView): void => {
    const offset = tokenOffset(view.drift, view.side);
    for (const t of timers) clearTimeout(t);
    timers = [];

    if (shownStep === null) {
      // First draw: place without animation.
      placeToken(view.step, offset, 0, 0);
      shownStep = view.step;
      shownOffset = offset;
      return;
    }

    const hops = stonePath(shownStep, view.step);
    const from = shownStep;
    shownStep = view.step;
    if (hops.length === 0) {
      if (offset !== shownOffset) placeToken(view.step, offset, TOKEN_OFFSET_MS, TOKEN_OFFSET_MS);
      shownOffset = offset;
      return;
    }
    // Intermediate stones keep the old offset; the last hop applies the new one together.
    const startOffset = shownOffset;
    shownOffset = offset;
    void from;
    hops.forEach((s, i) => {
      const last = i === hops.length - 1;
      const run = (): void =>
        safe(() => {
          const topMs = last && offset !== startOffset ? Math.max(TOKEN_OFFSET_MS, MOVE_MS_PER_STONE) : MOVE_MS_PER_STONE;
          placeToken(s, last ? offset : startOffset, MOVE_MS_PER_STONE, topMs);
          arc(MOVE_MS_PER_STONE);
        });
      if (i === 0) run();
      else timers.push(setTimeout(run, i * MOVE_MS_PER_STONE));
    });
  };

  let requestedBlur = 0;
  const applyBlur = (): void => {
    const px = blurPx(requestedBlur, viewportWidth());
    scene.style.filter = px > 0 ? `blur(${px}px)` : 'none';
  };

  const stage: Stage = {
    root,
    scene,
    token,
    portalOverlay,
    fog,
    mount(parent) {
      safe(() => {
        parent.appendChild(root);
        if (import.meta.env.DEV && typeof window !== 'undefined' && /[?&]stonemap\b/.test(window.location.search)) {
          void import('../dev/stoneMapper').then((m) => m.attachStoneMapper(root));
        }
      });
    },
    render(view) {
      safe(() => moveTo(view));
      safe(() => {
        fog.style.opacity = String(fogOpacity(view.drift, view.ghostInfluence));
      });
      safe(() => {
        portalOverlay.style.opacity = String(portalOverlayOpacity(view.drift));
      });
    },
    setBlur(px) {
      requestedBlur = px;
      safe(applyBlur);
    },
    destroy() {
      for (const t of timers) clearTimeout(t);
      timers = [];
      arcAnim?.cancel();
      safe(() => {
        root.remove();
      });
    },
  };
  return stage;
}
