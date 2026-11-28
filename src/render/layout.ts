// Stage layout tunables: Stone_Positions, Token size, move animation, Portal_Overlay region.
// All coordinates are normalized to the 16:9 stage (0..1). Pure data and helpers, no DOM access.

import { PORTAL_OVERLAY_OPACITY } from '../rules/constants';

export { PORTAL_OVERLAY_OPACITY };

/** Normalized stage position. `y` is where the Token's feet land. */
export interface StonePosition {
  readonly x: number;
  readonly y: number;
  /** Optional Token scale on this stone (1 when absent): smaller far away, larger near. */
  readonly scale?: number;
}

/**
 * Stone_Position per step, index 0 (Start_Gate) to 13 (Exit_Gate).
 * Measured by eye on the Backdrop_Image (`backdrop_img.webp`, 16:9), as pixel/960 and
 * pixel/540 on a 960x540 view of it. The image shows 12 stone slabs between the gates;
 * step 13 is the foot of the glowing arch. Refine in a browser with the dev
 * helper: open the dev server with `?stonemap`.
 */
export const STONE_POSITIONS: readonly StonePosition[] = [
  { x: 0.117, y: 0.726, scale: 0.95 }, // 0 Start_Gate
  { x: 0.151, y: 0.761, scale: 0.97 },
  { x: 0.207, y: 0.798, scale: 1 },
  { x: 0.284, y: 0.802, scale: 1 },
  { x: 0.351, y: 0.78, scale: 0.99 },
  { x: 0.411, y: 0.739, scale: 0.95 },
  { x: 0.474, y: 0.713, scale: 0.93 },
  { x: 0.552, y: 0.72, scale: 0.94 },
  { x: 0.611, y: 0.761, scale: 0.97 },
  { x: 0.679, y: 0.785, scale: 1 },
  { x: 0.755, y: 0.765, scale: 0.98 },
  { x: 0.801, y: 0.704, scale: 0.91 },
  { x: 0.844, y: 0.65, scale: 0.86 },
  { x: 0.8875, y: 0.607, scale: 0.82 }, // 13 Exit_Gate
];

/** Stone_Position for a step. Steps outside 0..13 are clamped. */
export function stonePosition(step: number): StonePosition {
  const i = Math.max(0, Math.min(STONE_POSITIONS.length - 1, Math.trunc(step)));
  return STONE_POSITIONS[i];
}

/** Token scale for a step (1 when the stone has none). */
export function stoneScale(step: number): number {
  return stonePosition(step).scale ?? 1;
}
/** Token height as a fraction of the stage height. */
export const TOKEN_HEIGHT = 0.15;

/** Move animation: time per stone passed, in ms. */
export const MOVE_MS_PER_STONE = 300;

/** Upward arc of a move, as a fraction of the stage height. */
export const MOVE_ARC = 0.01;

/** Portal region: centre and radius as fractions of the stage width. */
export interface PortalRegion {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export const PORTAL_REGION: PortalRegion = { x: 0.886, y: 0.48, radius: 0.09 };

export const PORTAL_OVERLAY_COLOR = '#090f12';

/** Stage aspect ratio (width / height). */
export const STAGE_ASPECT = 16 / 9;

/** CSS width for the stage element. */
export const STAGE_WIDTH_CSS = 'min(100vw, calc(100vh * 16 / 9))';
