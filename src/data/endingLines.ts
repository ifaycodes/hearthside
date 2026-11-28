// Ending lines. Short and quiet. The Sibling and the Player are unnamed.
// Text with synthesized sound cues only, never recorded audio.

/** The Sibling's line in every ending. */
export const DONE_YET_LINE = 'Done yet?';

/**
 * Swap_Ending: the Guide answers in the Player's voice. The shell renders this
 * as glitchy text so the Player knows it is not their own voice.
 */
export const SWAP_REPLY_LINE = 'Almost done';

/** Pulled_Ending: nothing is spoken. Only rustling answers the Sibling. */
export const PULLED_RUSTLING_LINE = '(rustling)';

export const SWAP_VIDEO_LINE = "You can't leave now. You will make a great guide";

export interface EndingScript {
  /** Lines in order. `glitch` marks text the shell draws as glitchy. */
  lines: { speaker: 'sibling' | 'player' | 'guide' | 'sound' | 'narration'; text: string; glitch?: boolean }[];
}

export const ENDING_LINES = {
  exit: {
    lines: [
      { speaker: 'sibling', text: DONE_YET_LINE },
    ],
  },
  swap: {
    lines: [
      { speaker: 'sibling', text: DONE_YET_LINE },
      { speaker: 'guide', text: SWAP_REPLY_LINE, glitch: true },
    ],
  },
  pulled: {
    lines: [
      { speaker: 'sibling', text: DONE_YET_LINE },
      { speaker: 'sound', text: PULLED_RUSTLING_LINE },
    ],
  },
} satisfies Record<'exit' | 'swap' | 'pulled', EndingScript>;
