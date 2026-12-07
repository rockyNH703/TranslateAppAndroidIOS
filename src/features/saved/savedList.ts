import { createMatcher, segmentPosition, type SegmentPosition } from '@/features/history/historyList';
import type { SavedPhrase } from '@/store/saved';

export type PhraseSort = 'recent' | 'az';

export interface PhraseItem {
  key: string;
  phrase: SavedPhrase;
  position: SegmentPosition;
}

/** Saved phrases as card rows, in the order given. */
export function toPhraseItems(phrases: readonly SavedPhrase[]): PhraseItem[] {
  return phrases.map((phrase, index) => ({ key: phrase.id, phrase, position: segmentPosition(index, phrases.length) }));
}

/** Searched (translation and source, accent-insensitive) and sorted. "Recent" keeps the store's newest-first order. */
export function buildPhraseItems(phrases: readonly SavedPhrase[], sort: PhraseSort, query: string): PhraseItem[] {
  const matches = createMatcher(query);
  const found = phrases.filter((phrase) => matches([phrase.translatedText, phrase.sourceText]));
  const ordered =
    sort === 'az'
      ? [...found].sort((a, b) => a.translatedText.localeCompare(b.translatedText, undefined, { sensitivity: 'base' }))
      : found;
  return toPhraseItems(ordered);
}

/** How many phrases are filed in each phrasebook. */
export function countByPhrasebook(phrases: readonly SavedPhrase[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const phrase of phrases) {
    if (phrase.phrasebookId) counts.set(phrase.phrasebookId, (counts.get(phrase.phrasebookId) ?? 0) + 1);
  }
  return counts;
}
