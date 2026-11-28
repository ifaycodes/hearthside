import { describe, it } from 'vitest';
import fc from 'fast-check';
import './setup';
import { normalize } from '../../src/rules/normalize';

// Feature: horror-game, Property 14: Normalization is case/space/article-insensitive and idempotent
// **Validates: Requirements 17.15, 6.1, 6.4**

const ws = fc.stringOf(fc.constantFrom(' ', '\t', '\n'), { minLength: 0, maxLength: 4 });
const ws1 = fc.stringOf(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 4 });
const article = fc.constantFrom('a', 'an', 'the');

// Words of ASCII letters/digits joined by single spaces: a canonical body.
const word = fc.stringOf(
  fc.constantFrom(...'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('')),
  { minLength: 1, maxLength: 8 },
);
const words = fc.array(word, { minLength: 1, maxLength: 5 });

// Randomly upper/lower-case each ASCII letter.
const recase = (s: string, flips: boolean[]): string =>
  s
    .split('')
    .map((c, i) => (flips[i % flips.length] ? c.toUpperCase() : c.toLowerCase()))
    .join('');

describe('Property 14: normalize', () => {
  it('is idempotent for all strings', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.fullUnicodeString(), fc.stringOf(fc.constantFrom('a', 'the', 'an', ' ', 'A', 'The', '\t'))), (s) => {
        const once = normalize(s);
        return normalize(once) === once;
      }),
    );
  });

  it('ignores letter case, outer/inner whitespace differences', () => {
    fc.assert(
      fc.property(
        words,
        fc.array(fc.boolean(), { minLength: 1, maxLength: 16 }),
        ws,
        ws,
        fc.array(ws1, { minLength: 5, maxLength: 5 }),
        (ws_, flips, pre, post, seps) => {
          const base = ws_.join(' ');
          const variant =
            pre + recase(ws_.map((w, i) => w + (i < ws_.length - 1 ? seps[i] : '')).join(''), flips) + post;
          return normalize(variant) === normalize(base);
        },
      ),
    );
  });

  it('ignores a leading a/an/the', () => {
    fc.assert(
      fc.property(
        words,
        article,
        fc.array(fc.boolean(), { minLength: 1, maxLength: 8 }),
        ws,
        ws1,
        (ws_, art, flips, pre, gap) => {
          const body = ws_.join(' ');
          const withArticle = pre + recase(art, flips) + gap + body;
          return normalize(withArticle) === normalize(body);
        },
      ),
    );
  });
});
