import { describe, expect, it } from 'vitest';
import {
  SCROLL_ONE_TRUE_LINE,
  SCROLL_RED_COLOR,
  SCROLL_RED_WORD,
  START_RIDDLE_LABEL,
  scrollIntroLines,
} from '../../src/data/scrollLines';
import { contrastRatio } from '../../src/rules/effects';
import { PALETTE } from '../../src/ui/palette';
import { splitRedWord } from '../../src/ui/riddleView';
import { blurPx } from '../../src/render/stage';

describe('game flow text', () => {
  it('adds the one-true-answer line on both paths', () => {
    expect(scrollIntroLines(true)).toContain(SCROLL_ONE_TRUE_LINE);
    expect(scrollIntroLines(false)).toContain(SCROLL_ONE_TRUE_LINE);
  });

  it('splits the line around the red word "true"', () => {
    const parts = splitRedWord(SCROLL_ONE_TRUE_LINE);
    expect(parts).toEqual(['There is only one ', SCROLL_RED_WORD, ' answer.']);
    expect(splitRedWord('Your first riddle')).toBeNull();
  });

  it('keeps the red word at 4.5:1 on the paper and the label fixed', () => {
    expect(contrastRatio(SCROLL_RED_COLOR, PALETTE.lantern)).toBeGreaterThanOrEqual(4.5);
    expect(START_RIDDLE_LABEL).toBe('Answer the riddle to walk the path');
  });

  it('stage blur never exceeds 1.5 px', () => {
    expect(blurPx(3, 1280)).toBe(1.5);
    expect(blurPx(3, 500)).toBe(0.75);
  });
});
