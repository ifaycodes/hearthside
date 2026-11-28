import { describe, expect, it } from 'vitest';
import { OPENING_SCRIPT } from '../../src/data/openingLines';
import { speakerLabel } from '../../src/ui/dialogueView';
import { PALETTE } from '../../src/ui/palette';
import { contrastRatio } from '../../src/rules/effects';

describe('Opening chat', () => {
  it('labels Sibling and Player and leaves narration unlabeled', () => {
    expect(speakerLabel('sibling')).toBe('Sibling');
    expect(speakerLabel('player')).toBe('Player');
    expect(speakerLabel('narration')).toBeNull();
    expect(OPENING_SCRIPT.at(-1)?.speaker).toBe('narration');
  });
  it('bubble colours reach 4.5:1', () => {
    expect(contrastRatio(PALETTE.bone, PALETTE.slate2)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(PALETTE.slate, PALETTE.lantern)).toBeGreaterThanOrEqual(4.5);
  });
});
