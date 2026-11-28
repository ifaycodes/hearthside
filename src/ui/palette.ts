// Palette sampled from the reference image (design.md "Palette"). Values mirror
// the custom properties in src/styles/base.css. Replaces the old Off_Tint palettes.

export const PALETTE = {
  night: '#090f12',
  night2: '#10181a',
  deep: '#162123',
  slate: '#1f292a',
  slate2: '#273739',
  stoneDark: '#394443',
  mist: '#485a5a',
  sky: '#3c535e',
  moss: '#344036',
  stone: '#a5a391',
  portal: '#99bfb1',
  lantern: '#dac290',
  cloak: '#765132',
  bone: '#e9e4cf',
} as const;

/** Georgia fallback stack, also the Opening chat font (bold). */
export const FALLBACK_FONT_STACK = "Georgia, 'Times New Roman', serif";

/** Keeper_Box geometry and rim fallback (design.md "Keeper_Box"). */
export const KEEPER_BOX = {
  maxLineLength: 200,
  minHeightPx: 72,
  rimPx: 2,
  rimColor: PALETTE.stoneDark,
} as const;

/** [text, background] pairs the page shows. Each must reach contrast 4.5:1. */
export const CONTRAST_PAIRS: ReadonlyArray<readonly [string, string]> = [
  [PALETTE.night2, PALETTE.lantern],
  [PALETTE.slate, PALETTE.lantern],
  [PALETTE.bone, PALETTE.slate2],
  [PALETTE.bone, PALETTE.night2],
];
