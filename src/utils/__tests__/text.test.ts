import { createId } from '../id';
import { countWords, normalizeForMatch, truncate } from '../text';

describe('text utilities', () => {
  it('normalises for matching only', () => {
    expect(normalizeForMatch('  ¿Dónde   ESTÁ?  ')).toBe('dónde está');
    expect(normalizeForMatch('It’s fine!')).toBe("it's fine");
    expect(normalizeForMatch('...')).toBe('');
  });

  it('counts words, one per character in scripts without spaces', () => {
    expect(countWords('Where is the nearest pharmacy?')).toBe(5);
    expect(countWords('駅はどこですか')).toBe(7);
    expect(countWords('  — ')).toBe(0);
    expect(countWords('')).toBe(0);
  });

  it('truncates with an ellipsis', () => {
    expect(truncate('Translation', 20)).toBe('Translation');
    expect(truncate('Translation', 6)).toBe('Trans…');
  });

  it('creates distinct ids', () => {
    const ids = new Set(Array.from({ length: 200 }, () => createId('x')));
    expect(ids.size).toBe(200);
    expect([...ids][0]).toMatch(/^x_/);
  });
});
