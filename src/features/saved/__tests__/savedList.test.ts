import { describe, expect, it } from '@jest/globals';

import type { SavedPhrase } from '@/store/saved';

import { phrasebookFormParams, phrasebookParams } from '../params';
import { buildPhraseItems, countByPhrasebook } from '../savedList';

function phrase(id: string, translatedText: string, sourceText: string, phrasebookId: string | null = null): SavedPhrase {
  return { id, key: id, source: 'en', target: 'pt-PT', sourceText, translatedText, createdAt: 0, phrasebookId };
}

// Store order is newest first.
const PHRASES = [
  phrase('p1', 'Onde fica a farmácia?', 'Where is the pharmacy?', 'b1'),
  phrase('p2', 'a conta, por favor', 'The bill, please', 'b1'),
  phrase('p3', 'Bom dia', 'Good morning', 'b2'),
];

describe('saved list helpers', () => {
  it('keeps the newest-first order for "Recent" and sorts by translation for A–Z', () => {
    expect(buildPhraseItems(PHRASES, 'recent', '').map((item) => item.key)).toEqual(['p1', 'p2', 'p3']);
    expect(buildPhraseItems(PHRASES, 'az', '').map((item) => item.key)).toEqual(['p2', 'p3', 'p1']);
  });

  it('searches translation and source without caring about accents, then positions the rows', () => {
    expect(buildPhraseItems(PHRASES, 'recent', 'FARMACIA')).toEqual([
      expect.objectContaining({ key: 'p1', position: 'only' }),
    ]);
    expect(buildPhraseItems(PHRASES, 'az', 'please').map((item) => item.position)).toEqual(['only']);
    expect(buildPhraseItems(PHRASES, 'recent', '').map((item) => item.position)).toEqual(['first', 'middle', 'last']);
  });

  it('counts phrases per phrasebook', () => {
    const counts = countByPhrasebook([...PHRASES, phrase('p4', 'Olá', 'Hello')]);
    expect(counts.get('b1')).toBe(2);
    expect(counts.get('b2')).toBe(1);
    expect(counts.size).toBe(2);
  });

  it('accepts only well-formed phrasebook ids from routes', () => {
    expect(phrasebookParams.safeParse({ id: 'b_mf3k2a9x' }).success).toBe(true);
    expect(phrasebookParams.safeParse({ id: '../settings' }).success).toBe(false);
    expect(phrasebookParams.safeParse({ id: ['b_1', 'b_2'] }).success).toBe(false);
    expect(phrasebookParams.safeParse({}).success).toBe(false);
    expect(phrasebookFormParams.safeParse({})).toEqual({ success: true, data: {} });
    expect(phrasebookFormParams.safeParse({ id: 'b_1' }).data?.id).toBe('b_1');
    expect(phrasebookFormParams.safeParse({ id: 'x'.repeat(65) }).success).toBe(false);
  });
});
