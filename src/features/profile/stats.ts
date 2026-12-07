import type { HistoryEntry } from '@/store/history';
import { countWords } from '@/utils/text';

export type DatedEntry = Pick<HistoryEntry, 'sourceText' | 'createdAt' | 'updatedAt'>;

/** Local calendar day, so a streak follows the phone's midnight (and survives daylight-saving changes). */
function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** Words in the source text of translations last used in the current calendar month. */
export function wordsThisMonth(entries: readonly DatedEntry[], now: number = Date.now()): number {
  const today = new Date(now);
  return entries.reduce((sum, entry) => {
    const updated = new Date(entry.updatedAt);
    const sameMonth = updated.getFullYear() === today.getFullYear() && updated.getMonth() === today.getMonth();
    return sameMonth ? sum + countWords(entry.sourceText) : sum;
  }, 0);
}

/**
 * Consecutive calendar days with at least one translation, ending today, or yesterday when nothing has been
 * translated yet today. An entry marks both the day it was created and the day it was last used.
 */
export function dayStreak(entries: readonly DatedEntry[], now: number = Date.now()): number {
  const active = new Set(entries.flatMap((entry) => [dayKey(new Date(entry.createdAt)), dayKey(new Date(entry.updatedAt))]));
  const day = new Date(now);
  if (!active.has(dayKey(day))) day.setDate(day.getDate() - 1);
  let streak = 0;
  while (active.has(dayKey(day))) {
    streak += 1;
    day.setDate(day.getDate() - 1);
  }
  return streak;
}
