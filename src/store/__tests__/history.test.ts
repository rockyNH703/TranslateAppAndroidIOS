import { limits } from '@/theme/tokens';

import {
  MERGE_WINDOW_MS,
  groupHistoryByDay,
  mergeIntoHistory,
  useHistory,
  type HistoryEntry,
  type RecordInput,
} from '../history';
import { defaultSettings, useSettings } from '../settings';

const NOW = new Date(2026, 11, 7, 12, 0, 0).getTime();

function input(sourceText: string, overrides: Partial<RecordInput> = {}): RecordInput {
  return {
    kind: 'text',
    source: 'en',
    target: 'pt-PT',
    sourceText,
    translatedText: `pt: ${sourceText}`,
    isDemo: true,
    ...overrides,
  };
}

let sequence = 0;
const makeId = () => `id-${++sequence}`;

describe('mergeIntoHistory', () => {
  it('adds new entries first', () => {
    const first = mergeIntoHistory([], input('Hello'), NOW, makeId);
    const second = mergeIntoHistory(first, input('Thank you'), NOW + MERGE_WINDOW_MS + 1, makeId);
    expect(second.map((entry) => entry.sourceText)).toEqual(['Thank you', 'Hello']);
  });

  it('ignores empty text or an empty translation', () => {
    expect(mergeIntoHistory([], input('   '), NOW, makeId)).toEqual([]);
    expect(mergeIntoHistory([], input('Hello', { translatedText: ' ' }), NOW, makeId)).toEqual([]);
  });

  it('updates the same entry while a phrase is still being typed', () => {
    const typing = mergeIntoHistory([], input('Where is'), NOW, makeId);
    const finished = mergeIntoHistory(typing, input('Where is the station?'), NOW + 5_000, makeId);
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({ id: typing[0]?.id, sourceText: 'Where is the station?', createdAt: NOW, updatedAt: NOW + 5_000 });
  });

  it('starts a new entry once the merge window has passed', () => {
    const typing = mergeIntoHistory([], input('Where is'), NOW, makeId);
    const later = mergeIntoHistory(typing, input('Where is the station?'), NOW + MERGE_WINDOW_MS + 1, makeId);
    expect(later).toHaveLength(2);
  });

  it('moves a repeated phrase to the top instead of duplicating it', () => {
    let entries: HistoryEntry[] = [];
    entries = mergeIntoHistory(entries, input('Good morning'), NOW, makeId);
    entries = mergeIntoHistory(entries, input('The bill, please'), NOW + MERGE_WINDOW_MS + 1, makeId);
    entries = mergeIntoHistory(entries, input('good morning!'), NOW + 2 * MERGE_WINDOW_MS + 2, makeId);
    expect(entries).toHaveLength(2);
    expect(entries[0]?.sourceText).toBe('good morning!');
  });

  it('keeps every conversation as its own entry', () => {
    let entries: HistoryEntry[] = [];
    entries = mergeIntoHistory(entries, input('Hi', { kind: 'conversation' }), NOW, makeId);
    entries = mergeIntoHistory(entries, input('Hi', { kind: 'conversation' }), NOW + 1, makeId);
    expect(entries).toHaveLength(2);
  });

  it('caps the list', () => {
    let entries: HistoryEntry[] = [];
    for (let i = 0; i < limits.historyMax + 5; i += 1) {
      entries = mergeIntoHistory(entries, input(`Phrase ${i}`), NOW + i * (MERGE_WINDOW_MS + 1), makeId);
    }
    expect(entries).toHaveLength(limits.historyMax);
    expect(entries[0]?.sourceText).toBe(`Phrase ${limits.historyMax + 4}`);
  });
});

describe('useHistory store', () => {
  afterEach(() => {
    useHistory.setState({ entries: [] });
    useSettings.setState(defaultSettings('en'));
  });

  it('records, removes and clears', () => {
    const entry = useHistory.getState().record(input('Good morning'));
    expect(entry?.sourceText).toBe('Good morning');
    useHistory.getState().remove(entry?.id ?? '');
    expect(useHistory.getState().entries).toHaveLength(0);
    useHistory.getState().record(input('The bill'));
    useHistory.getState().clear();
    expect(useHistory.getState().entries).toEqual([]);
  });

  it('records nothing when the owner turned history off', () => {
    useSettings.setState({ saveHistory: false });
    expect(useHistory.getState().record(input('Private'))).toBeNull();
    expect(useHistory.getState().entries).toEqual([]);
  });
});

describe('groupHistoryByDay', () => {
  it('labels today, yesterday, this week and older days', () => {
    const at = (daysAgo: number, hour: number) => new Date(2026, 11, 7 - daysAgo, hour).getTime();
    const entries = [0, 1, 3, 30].map((daysAgo, index) => ({
      ...input(`Phrase ${index}`),
      id: `e${index}`,
      createdAt: at(daysAgo, 9),
      updatedAt: at(daysAgo, 9),
    }));
    const sections = groupHistoryByDay(entries, NOW);
    expect(sections.map((section) => section.title)).toEqual([
      'Today',
      'Yesterday',
      new Date(at(3, 0)).toLocaleDateString(undefined, { weekday: 'long' }),
      new Date(at(30, 0)).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    ]);
    expect(sections.every((section) => section.data.length === 1)).toBe(true);
  });
});
