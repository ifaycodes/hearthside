// Effects math: Fog, Haze, Token offset, Portal_Overlay,
// heartbeat tempo, blur clamp and contrast.
// Pure: no DOM, timers, or audio.

import {
  BLUR_LIMIT_PX,
  DRIFT_MAX,
  DRIFT_MIN,
  FOG_BY_DRIFT,
  FOG_MAX,
  GHOST_INFLUENCE_CAP,
  HAZE_CAP,
  HAZE_PER_INFLUENCE,
  HEARTBEAT_BPM_MAX,
  HEARTBEAT_BPM_REST,
  PORTAL_OVERLAY_OPACITY,
  TOKEN_OFFSET_DOWN,
  TOKEN_OFFSET_UP,
} from './constants';

/** Viewport width (CSS px) below which fewer effects are shown. */
export const FULL_EFFECTS_MIN_WIDTH = 768;

/** Side of the path the Token drifts toward while Drift is above 0. */
export type TokenDriftSide = 'up' | 'down';

const clamp = (v: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

const driftIndex = (drift: number): number =>
  Math.trunc(clamp(drift, DRIFT_MIN, DRIFT_MAX));

/** Haze from Ghost_Influence: min(HAZE_CAP, HAZE_PER_INFLUENCE * min(ghost, cap)). */
export function hazeOpacity(ghostInfluence: number): number {
  return Math.min(
    HAZE_CAP,
    HAZE_PER_INFLUENCE * clamp(ghostInfluence, 0, GHOST_INFLUENCE_CAP),
  );
}

/** Fog layer opacity: min(FOG_MAX, FOG_BY_DRIFT[drift] + haze). Ignores Drift_Side. */
export function fogOpacity(drift: number, ghostInfluence: number): number {
  return Math.min(FOG_MAX, FOG_BY_DRIFT[driftIndex(drift)] + hazeOpacity(ghostInfluence));
}

/**
 * Vertical Token offset in stage-height fractions, added to the Stone_Position y.
 * Negative moves up the screen. A null side (Drift 0) gives 0.
 */
export function tokenOffset(drift: number, side: TokenDriftSide | null): number {
  const i = driftIndex(drift);
  if (i === 0 || side === null) return 0;
  return (side === 'up' ? TOKEN_OFFSET_UP : TOKEN_OFFSET_DOWN)[i];
}

/** Portal_Overlay scrim opacity. The Gate_Light level equals Drift. */
export function portalOverlayOpacity(drift: number): number {
  return PORTAL_OVERLAY_OPACITY[driftIndex(drift)];
}

/** Blur in px limited to [0, BLUR_LIMIT_PX]. Every blur in the Game goes through this. */
export function clampBlur(px: number): number {
  return Math.min(Math.max(Number.isFinite(px) ? px : 0, 0), BLUR_LIMIT_PX);
}

/** Heartbeat tempo, rising monotonically from rest to max with Ghost_Influence. */
export function heartbeatBpm(ghostInfluence: number): number {
  const t = clamp(ghostInfluence, 0, GHOST_INFLUENCE_CAP) / GHOST_INFLUENCE_CAP;
  return HEARTBEAT_BPM_REST + t * (HEARTBEAT_BPM_MAX - HEARTBEAT_BPM_REST);
}

// ---- Contrast (WCAG 2.x relative luminance) ----

function parseHex(color: string): [number, number, number] {
  let h = color.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`Invalid hex color: ${color}`);
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function luminance(color: string): number {
  const [r, g, b] = parseHex(color).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two hex colors, from 1 to 21 (Req 13.8). */
export function contrastRatio(fg: string, bg: string): number {
  const a = luminance(fg);
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
