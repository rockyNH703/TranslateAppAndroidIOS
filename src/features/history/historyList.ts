import { displayCode } from '@/features/languages/catalog';
import { groupHistoryByDay, type HistoryEntry, type HistoryKind } from '@/store/history';

export type HistoryFilter = 'all' | HistoryKind;

/** Where a row sits in its card, so virtualised rows can draw one card per group (see CardSegment). */
export type SegmentPosition = 'first' | 'middle' | 'last' | 'only';

export type HistoryListItem =
  | { type: 'header'; key: string; title: string }
  | { type: 'row'; key: string; entry: HistoryEntry; position: SegmentPosition };

/** Lower-case and without accents, so "farmacia" finds "farmácia". For matching only, never for display. */
export function foldText(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** A test that passes when any of the values contains the query (case- and accent-insensitive). Empty matches all. */
export function createMatcher(query: string): (values: readonly string[]) => boolean {
  const needle = foldText(query.trim());
  return (values) => needle === '' || values.some((value) => foldText(value).includes(needle));
}

export function segmentPosition(index: number, length: number): SegmentPosition {
  if (length === 1) return 'only';
  if (index === 0) return 'first';
  return index === length - 1 ? 'last' : 'middle';
}

/** "1 phrase", "24 phrases". */
export function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function searchableText(entry: HistoryEntry): string[] {
  const turns = entry.turns ?? [];
  return [entry.sourceText, entry.translatedText, ...turns.flatMap((turn) => [turn.sourceText, turn.translatedText])];
}

export function filterHistory(entries: readonly HistoryEntry[], filter: HistoryFilter, query: string): HistoryEntry[] {
  const matches = createMatcher(query);
  return entries.filter((entry) => (filter === 'all' || entry.kind === filter) && matches(searchableText(entry)));
}

export function countByKind(entries: readonly HistoryEntry[]): Record<HistoryFilter, number> {
  const count = (kind: HistoryKind) => entries.filter((entry) => entry.kind === kind).length;
  return { all: entries.length, text: count('text'), voice: count('voice'), conversation: count('conversation') };
}

/** Day headers ("Today", "Yesterday", …), each followed by that day's rows, flattened for FlashList. */
export function buildHistoryItems(entries: readonly HistoryEntry[], now: number = Date.now()): HistoryListItem[] {
  return groupHistoryByDay(entries, now).flatMap((section): HistoryListItem[] => [
    { type: 'header', key: `day-${section.key}`, title: section.title },
    ...section.data.map(
      (entry, index): HistoryListItem => ({
        type: 'row',
        key: entry.id,
        entry,
        position: segmentPosition(index, section.data.length),
      }),
    ),
  ]);
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** Local 24-hour time: "09:38". */
export function formatTime(time: number): string {
  const date = new Date(time);
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

/** The mono line above a row: "EN to PT, 09:38". A conversation goes both ways: "EN and JA, 14:12". */
export function historyMeta(entry: HistoryEntry): string {
  const joiner = entry.kind === 'conversation' ? 'and' : 'to';
  return `${displayCode(entry.source)} ${joiner} ${displayCode(entry.target)}, ${formatTime(entry.updatedAt)}`;
}
