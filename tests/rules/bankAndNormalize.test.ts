import { describe, expect, it } from 'vitest';
import { getRiddleById } from '../../src/data/riddles';
import { classifyAnswer, normalize } from '../../src/rules/normalize';

function cls(id: string, input: string) {
  const r = getRiddleById(id);
  if (!r) throw new Error(`missing riddle ${id}`);
  return classifyAnswer(r, normalize(input));
}

describe('bank entries (Req 6.1, 15.1)', () => {
  it.each([
    ['candle', 'a candle', 'lantern', 'taper'],
    ['key', 'key', 'a lock', 'skeleton key'],
    ['attic-door', 'The Attic Door', 'cellar door', 'attic'],
    ['gate', 'the gate', 'a fence', 'wooden gate'],
    ['tree', 'a tree', 'sponge', 'oak tree'],
  ])('%s resolves true, decoy and variants', (id, trueIn, decoyIn, variant) => {
    expect(cls(id, trueIn)).toBe('true');
    expect(cls(id, decoyIn)).toBe('decoy');
    expect(cls(id, variant)).toBe('true');
    expect(cls(id, 'banana')).toBe('wrong');
  });

  it('decoy variants classify as decoy', () => {
    expect(cls('attic-door', 'basement door')).toBe('decoy');
    expect(cls('candle', 'oil lamp')).toBe('decoy');
  });
});

describe('normalize edges (Req 15.2)', () => {
  it('empty string stays empty', () => {
    expect(normalize('')).toBe('');
  });
  it('whitespace only becomes empty', () => {
    expect(normalize('   \t  ')).toBe('');
  });
  it('lone article is kept', () => {
    expect(normalize('the')).toBe('the');
    expect(normalize('  A ')).toBe('a');
  });
  it('empty and lone article classify as wrong', () => {
    expect(cls('candle', '')).toBe('wrong');
    expect(cls('candle', 'a')).toBe('wrong');
  });
});
