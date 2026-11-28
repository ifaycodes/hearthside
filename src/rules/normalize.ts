// Normalization and answer classification. Pure; no DOM, timers or audio.

import type { AnswerClass, Riddle, RiddleAnswer } from './types';

const LEADING_ARTICLE = /^(?:a|an|the)\s+(?=\S)/;

/**
 * Lowercase, trim, collapse inner whitespace and strip leading articles
 * ("a", "an", "the"). A lone article is kept. Leading articles are stripped
 * repeatedly so that normalize(normalize(x)) === normalize(x) always holds
 * (stripping only once would turn "the the x" into "the x", then "x").
 */
export function normalize(input: string): string {
  let s = input.toLowerCase().trim().replace(/\s+/g, ' ');
  let prev: string;
  do {
    prev = s;
    s = s.replace(LEADING_ARTICLE, '');
  } while (s !== prev);
  return s;
}

function matches(answer: RiddleAnswer, normalizedInput: string): boolean {
  return [answer.canonical, ...answer.variants].some(
    (a) => normalize(a) === normalizedInput,
  );
}

/** Classify an already-normalized input against a riddle's accepted answers. */
export function classifyAnswer(riddle: Riddle, normalizedInput: string): AnswerClass {
  if (matches(riddle.trueAnswer, normalizedInput)) return 'true';
  if (matches(riddle.decoyAnswer, normalizedInput)) return 'decoy';
  return 'wrong';
}
