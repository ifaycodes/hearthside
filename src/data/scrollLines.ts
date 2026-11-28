// Scroll text shown when the Scene first appears (Requirement 5.2, 5.3).
// Plain, short sentences. The caution line is only for the Guide_Path.

/** Intro Scroll text. */
export const SCROLL_INTRO_LINE = 'Stay on the path, or the shadows will take you.';

/** Added to the intro when the Player chose help. */
export const SCROLL_GUIDE_CAUTION_LINE = 'Be careful whose advice you listen to.';

/** Closes the intro Scroll. */

/** Shown on both paths. The word in SCROLL_RED_WORD is drawn in dark red. */
export const SCROLL_ONE_TRUE_LINE = 'There is only one true answer.';

/** The word of SCROLL_ONE_TRUE_LINE shown in red. */
export const SCROLL_RED_WORD = 'true';

/** Dark but clearly red text colour on the paper (5.3:1 on lantern). */
export const SCROLL_RED_COLOR = '#8b1a1a';

/** Label of the bouncing button shown once after the intro Scroll. */
export const START_RIDDLE_LABEL = 'Answer the riddle to walk the path';

/** Intro lines in display order. */
export function scrollIntroLines(guidePath: boolean): string[] {
  return guidePath
    ? [SCROLL_INTRO_LINE, SCROLL_GUIDE_CAUTION_LINE, SCROLL_ONE_TRUE_LINE]
    : [SCROLL_INTRO_LINE, SCROLL_ONE_TRUE_LINE];
}
