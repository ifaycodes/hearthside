// Single list of tunables. Rules code and shell both import from here.

// Path
/** Start_Gate is step 0; the Player starts on step 1. */
export const STEP_COUNT = 13;
export const START_STEP = 1;

// Stake
export const STAKE_MIN = 1;
export const STAKE_MAX = 5;

// Step values
export const HARD_RIDDLE_STEP_VALUE = 3;
export const NORMAL_STEP_VALUE = 1;

// Drift (the Gate_Light level always equals Drift)
export const DRIFT_MIN = 0;
export const DRIFT_MAX = 3;
/** Drift removed by a True_Answer: min(drift, TRUE_ANSWER_DRIFT_RELIEF). */
export const TRUE_ANSWER_DRIFT_RELIEF = 2;

// Ghost_Influence
export const GHOST_INFLUENCE_STEP = 1;
export const GHOST_INFLUENCE_CAP = 6;

// Fog and Haze: fogOpacity = min(FOG_MAX, FOG_BY_DRIFT[drift] + haze)
export const FOG_BY_DRIFT: readonly number[] = [0.04, 0.22, 0.42, 0.62];
export const HAZE_PER_INFLUENCE = 0.025;
export const HAZE_CAP = 0.15;
export const FOG_MAX = 0.85;

// Token off-path vertical offsets in stage-height fractions, indexed by Drift 0..3.
// Negative moves the Token up the screen.
export const TOKEN_OFFSET_UP: readonly number[] = [0, -0.04, -0.08, -0.12];
export const TOKEN_OFFSET_DOWN: readonly number[] = [0, 0.05, 0.1, 0.14];

// Portal_Overlay scrim opacity, indexed by Drift 0..3.
export const PORTAL_OVERLAY_OPACITY: readonly number[] = [0, 0.3, 0.55, 0.8];

// Blur_Limit: no blur in the Game exceeds this.
export const BLUR_LIMIT_PX = 1.5;

// Timer, hints, help
export const ANSWER_TIMER_S = 60;
export const BAD_HINT_SHARE = 0.7;
export const MAX_HELP_OFFERS = 1;

// Audio timings used by src/audio/engine.ts and heartbeat tempo.
export const CLICK_MS = 40;
export const HEARTBEAT_BPM_REST = 60;
export const HEARTBEAT_BPM_MAX = 140;
