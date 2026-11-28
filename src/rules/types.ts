// Pure data types for the path and riddle model. No DOM, timers or audio.

export type Phase =
  | 'stakePick'
  | 'pathChoice'
  | 'confirmAlone'
  | 'playing'
  | 'ended';

export type PathKind = 'guide' | 'alone';
export type EndingKind = 'exit' | 'swap' | 'pulled';
export type AnswerClass = 'true' | 'decoy' | 'wrong';
export type DriftLevel = 0 | 1 | 2 | 3;
/** Off-path direction: `up` is toward the back of the forest, `down` toward the foreground. */
export type DriftSide = 'up' | 'down';

export interface RiddleAnswer {
  canonical: string;
  variants: string[];
}

export interface Riddle {
  id: string;
  text: string;
  difficulty: 'hard' | 'normal';
  trueAnswer: RiddleAnswer;
  decoyAnswer: RiddleAnswer;
  goodHint: string; // Guide_Path line steering toward trueAnswer
  badHint: string; // Guide_Path line steering toward decoyAnswer
  decoyProof: string; // author-facing note: why decoyAnswer is checkably wrong from `text`
}

export interface RiddleQueueState {
  seed: number; // seed this queue (or latest reshuffle) was derived from
  order: string[]; // riddle ids, in play order
  hardPositions: Set<number>; // indices within `order` that are Hard_Riddles
  cursor: number; // index of the next riddle to serve
  reshuffleCount: number; // how many times the bank has been reshuffled
}

export interface PendingHint {
  kind: 'good' | 'bad';
  targetAnswer: 'true' | 'decoy';
}

export interface GameState {
  phase: Phase;
  rngState: number; // mulberry32 state, advances on every draw
  stake: number | null; // 1..5, set once
  path: PathKind | null;
  step: number; // 0..13
  drift: DriftLevel;
  ghostInfluence: number; // monotonic, non-negative; uses clamp at GHOST_INFLUENCE_CAP
  helpOffersMade: number; // 0..MAX_HELP_OFFERS, counted when the offer is made
  helpOfferPending: boolean; // true from a made Help_Offer until accepted or declined
  gateWarningGiven: boolean;
  riddleQueue: RiddleQueueState;
  currentRiddleIndex: number;
  turn: number; // resolved answers so far; 0 means the First_Riddle
  driftSide: DriftSide | null; // side of the current Off_Path_Episode; null at Drift 0
  nextDriftSide: DriftSide; // side the next episode will use; starts `up`
  pendingHint: PendingHint | null;
  assistMode: boolean;
  ending: EndingKind | null;
}

export type Action =
  | { type: 'pickStake'; value: number; at: number }
  | { type: 'choosePath'; path: PathKind; at: number }
  | { type: 'confirmAlone'; confirmed: boolean; at: number }
  | { type: 'acceptHelpOffer'; accepted: boolean; at: number }
  | { type: 'submitAnswer'; text: string; elapsedMs: number; at: number }
  | { type: 'timeout'; elapsedMs: number; at: number }
  | { type: 'tick'; at: number } // display-only countdown re-render driver
  | { type: 'newGame'; seed: number; at: number; assistMode?: boolean };

export type GameEvent =
  | { type: 'stakePicked'; stake: number }
  | { type: 'pathChosen'; path: PathKind }
  | { type: 'helpOffered'; count: number }
  | { type: 'helpOfferResolved'; accepted: boolean }
  | { type: 'answerResolved'; classification: AnswerClass; from: number; to: number; hard: boolean }
  | { type: 'driftChanged'; from: number; to: number }
  | { type: 'ghostInfluenceChanged'; from: number; to: number }
  | { type: 'gateWarningGiven' }
  | { type: 'riddleAdvanced'; riddleId: string; hint: PendingHint | null }
  | { type: 'endingReached'; kind: EndingKind };

export type RejectReason =
  | 'gameEnded'
  | 'wrongPhase'
  | 'invalidStake'
  | 'invalidAction'
  | 'timeoutInAssistMode'
  | 'emptyAnswer';

export type StepResult =
  | { ok: true; state: GameState; events: GameEvent[] }
  | { ok: false; reason: RejectReason };
