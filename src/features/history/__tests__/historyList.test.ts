import { describe, expect, it } from '@jest/globals';

import type { HistoryEntry } from '@/store/history';

import {
  buildHistoryItems,
  countByKind,
  filterHistory,
  formatTime,
  historyMeta,
  plural,
  segmentPosition,
} from '../historyList';

const NOW = new Date(2026, 11, 7, 18, 0).getTime();
const at = (daysAgo: number, hours: number, minutes: number) =>
  new Date(2026, 11, 7 - daysAgo, hours, minutes).getTime();

function entry(overrides: Partial<HistoryEntry> & Pick<HistoryEntry, 'id'>): HistoryEntry {
  return {
    kind: 'text',
    source: 'en',
    target: 'pt-PT',
    sourceText: 'Where is the nearest pharmacy?',
    translatedText: 'Onde fica a farmácia mais próxima?',
    isDemo: false,
    createdAt: at(0, 9, 38),
    updatedAt: at(0, 9, 38),
    ...overrides,
  };
}

const ENTRIES: HistoryEntry[] = [
  entry({ id: 'a' }),
  entry({ id: 'b', kind: 'voice', source: 'pt-PT', target: 'en', sourceText: 'Obrigado pela ajuda', translatedText: 'Thanks for the help', updatedAt: at(0, 9, 12) }),
  entry({ id: 'c', sourceText: 'Café com leite', translatedText: 'Coffee with milk', updatedAt: at(0, 8, 50) }),
  entry({
    id: 'd',
    kind: 'conversation',
    source: 'en',
    target: 'ja',
    sourceText: 'Is this the bus stop?',
    translatedText: 'ここはバス停ですか？',
    updatedAt: at(1, 14, 12),
    turns: [
      { id: 't1', speaker: 'them', source: 'ja', target: 'en', sourceText: 'はい', translatedText: 'Yes, the station is near', createdAt: at(1, 14, 13) },
    ],
  }),
];

describe('history list helpers', () => {
  it('groups entries into Today and Yesterday with card positions', () => {
    const items = buildHistoryItems(ENTRIES, NOW);
    expect(items.map((item) => (item.type === 'header' ? item.title : `${item.entry.id}:${item.position}`))).toEqual([
      'Today',
      'a:first',
      'b:middle',
      'c:last',
      'Yesterday',
      'd:only',
    ]);
  });

  it('filters by kind', () => {
    expect(filterHistory(ENTRIES, 'voice', '').map((item) => item.id)).toEqual(['b']);
    expect(filterHistory(ENTRIES, 'conversation', '').map((item) => item.id)).toEqual(['d']);
    expect(filterHistory(ENTRIES, 'all', '')).toHaveLength(4);
  });

  it('searches source and translation, ignoring case and accents', () => {
    expect(filterHistory(ENTRIES, 'all', 'FARMACIA').map((item) => item.id)).toEqual(['a']);
    expect(filterHistory(ENTRIES, 'all', 'cafe').map((item) => item.id)).toEqual(['c']);
    expect(filterHistory(ENTRIES, 'all', '  thanks ').map((item) => item.id)).toEqual(['b']);
    expect(filterHistory(ENTRIES, 'text', 'thanks')).toEqual([]);
  });

  it('searches inside conversation turns', () => {
    expect(filterHistory(ENTRIES, 'all', 'station').map((item) => item.id)).toEqual(['d']);
  });

  it('counts entries per kind', () => {
    expect(countByKind(ENTRIES)).toEqual({ all: 4, text: 2, voice: 1, conversation: 1 });
  });

  it('formats the meta line with codes and local time', () => {
    expect(historyMeta(ENTRIES[0] as HistoryEntry)).toBe('EN to PT, 09:38');
    expect(historyMeta(ENTRIES[3] as HistoryEntry)).toBe('EN and JA, 14:12');
    expect(formatTime(at(0, 7, 4))).toBe('07:04');
  });

  it('positions segments and pluralises', () => {
    expect([segmentPosition(0, 1), segmentPosition(0, 3), segmentPosition(1, 3), segmentPosition(2, 3)]).toEqual([
      'only',
      'first',
      'middle',
      'last',
    ]);
    expect(plural(1, 'turn')).toBe('1 turn');
    expect(plural(4, 'turn')).toBe('4 turns');
  });
});
