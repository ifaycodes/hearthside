import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import './setup';
import { RIDDLES } from '../../src/data/riddles';
import { normalize } from '../../src/rules/normalize';

// Feature: horror-game, Property 18: Riddle bank answers differ after Normalization
// **Validates: Requirements 17.19, 5.6, 5.8**

const ARTICLE = /^(?:a|an|the)\s/i;
const riddle = fc.constantFrom(...RIDDLES);
const forms = (a: { canonical: string; variants: string[] }): string[] => [a.canonical, ...a.variants];

describe('Property 18: riddle bank answers', () => {
  it('bank has at least 5 hard riddles and unique ids', () => {
    expect(RIDDLES.filter((r) => r.difficulty === 'hard').length).toBeGreaterThanOrEqual(5);
    expect(new Set(RIDDLES.map((r) => r.id)).size).toBe(RIDDLES.length);
  });

  it('true and decoy answers (canonical and variants) never overlap after normalization', () => {
    fc.assert(
      fc.property(riddle, (r) => {
        const t = new Set(forms(r.trueAnswer).map(normalize));
        const d = forms(r.decoyAnswer).map(normalize);
        expect(normalize(r.trueAnswer.canonical)).not.toBe(normalize(r.decoyAnswer.canonical));
        for (const x of d) expect(t.has(x), `${r.id}: "${x}" is in both answers`).toBe(false);
      }),
    );
  });

  it('each answer has an article-less canonical form and at least one synonym variant', () => {
    fc.assert(
      fc.property(riddle, fc.constantFrom('trueAnswer', 'decoyAnswer' as const), (r, which) => {
        const a = r[which as 'trueAnswer' | 'decoyAnswer'];
        expect(normalize(a.canonical).length, `${r.id}.${which} empty`).toBeGreaterThan(0);
        expect(ARTICLE.test(a.canonical.trim()), `${r.id}.${which} canonical has article`).toBe(false);
        const canon = normalize(a.canonical);
        const synonyms = a.variants.map(normalize).filter((v) => v !== canon);
        expect(synonyms.length, `${r.id}.${which} has no synonym variant`).toBeGreaterThanOrEqual(1);
      }),
    );
  });

  it('good and bad hints are non-empty and at most 200 characters', () => {
    fc.assert(
      fc.property(riddle, (r) => {
        for (const h of [r.goodHint, r.badHint]) {
          expect(h.trim().length, `${r.id} empty hint`).toBeGreaterThan(0);
          expect(h.length, `${r.id} hint too long`).toBeLessThanOrEqual(200);
        }
      }),
    );
  });
});
