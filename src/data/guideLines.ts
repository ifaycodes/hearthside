// Guide and Keeper lines. The Guide speaks every voice, including the Keeper.

/** Keeper greeting at the closed gate. Flat and quiet. */
export const KEEPER_GREETING_LINES: string[] = [
  'Welcome.\nThe gate has been waiting.',
];

/** Keeper's number question (Requirement 3.2). */
export const PICK_NUMBER_LINE = 'Pick a number. Test your luck (1 to 5)';

/** Help question, asked once the Stake is recorded (Requirement 4.1). */
export const HELP_QUESTION_LINES: string[] = [
  'Would you like some help on the way? I know this path well.',
];

/** Keeper line after a True_Answer on a Hard_Riddle (Requirement 8.3). */
export const FAVOURED_LINE = 'You have been favoured.';

/** Shown when the Player declines help and is asked to confirm. */
export const CONFIRM_ALONE_LINES: string[] = [
  'Are you sure? It is a long path on your own.',
];

/** Alone_Path taunts. Cold and smug. No hints. */
export const ALONE_TAUNT_LINES: string[] = [
  'Look at the clock.',
  "Let's see how smart you are.",
  'Take your time. You do not have much of it.',
  'Is that your answer?',
  'Nobody is coming to help you.',
];

/** Alone_Path line after a wrong answer or timeout, alongside a Help_Offer. */
export const ALONE_AFTER_WRONG_LINES: string[] = [
  'Wrong. I thought so.',
  'Wrong. Again... Tsk',
];

/**
 * Help_Offer lines. At most 2 offers per playthrough are made by the rules;
 * these are only the words.
 */
export const HELP_OFFER_LINES: string[] = [
  'You look stuck. Do you want me to help you?',
];

/** Said when the Player accepts a Help_Offer. */
export const HELP_ACCEPTED_LINES: string[] = [
  'Good. Stay close. I will tell you what I think.',
];

/** Said when the Player declines a Help_Offer. */
export const HELP_DECLINED_LINES: string[] = [
  'All right. Go on, then.',
];

/** Keeper line at the start gate (first Gate_Warning). Flat and quiet. */
export const GATE_WARNING_LINE = "Don't come back here.";

/** Said when Ghost_Influence rises. Flat, as if nothing happened. */
export const DONT_WORRY_LINE = "Don't worry about that.";
