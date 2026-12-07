import { describe, expect, it } from '@jest/globals';

import { dayStreak, wordsThisMonth, type DatedEntry } from '../stats';

/** Local time, like the phone's calendar. */
const at = (month: number, day: number, hour = 12, minute = 0) => new Date(2026, month, day, hour, minute).getTime();
const NOW = at(11, 7, 15); // 7 December 2026, 15:00

function entry(sourceText: string, updatedAt: number, createdAt: number = updatedAt): DatedEntry {
  return { sourceText, createdAt, updatedAt };
}

describe('wordsThisMonth', () => {
  it('adds up the source words of translations used this calendar month', () => {
    const entries = [
      entry('Where is the station?', at(11, 7)),
      entry('Good morning', at(11, 1, 0, 0)),
      entry('Thank you very much', at(10, 30, 23, 59)),
      entry('Hello', new Date(2025, 11, 7).getTime()),
    ];
    expect(wordsThisMonth(entries, NOW)).toBe(6);
  });

  it('counts one word per character in scripts written without spaces', () => {
    expect(wordsThisMonth([entry('おはよう', at(11, 2))], NOW)).toBe(4);
  });

  it('is zero without history', () => {
    expect(wordsThisMonth([], NOW)).toBe(0);
  });
});

describe('dayStreak', () => {
  it('counts consecutive days ending today', () => {
    const entries = [entry('a', at(11, 7, 9)), entry('b', at(11, 6)), entry('c', at(11, 5, 23, 59))];
    expect(dayStreak(entries, NOW)).toBe(3);
  });

  it('keeps the streak when nothing has been translated yet today', () => {
    expect(dayStreak([entry('a', at(11, 6)), entry('b', at(11, 5))], NOW)).toBe(2);
  });

  it('stops at the first day without a translation', () => {
    expect(dayStreak([entry('a', at(11, 7)), entry('b', at(11, 6)), entry('c', at(11, 4))], NOW)).toBe(2);
  });

  it('is zero when the last translation was before yesterday', () => {
    expect(dayStreak([entry('a', at(11, 5))], NOW)).toBe(0);
    expect(dayStreak([], NOW)).toBe(0);
  });

  it('starts a new day at midnight', () => {
    const justAfterMidnight = at(11, 7, 0, 5);
    expect(dayStreak([entry('a', at(11, 6, 23, 55))], justAfterMidnight)).toBe(1);
    expect(dayStreak([entry('a', at(11, 6, 23, 55)), entry('b', at(11, 7, 0, 1))], justAfterMidnight)).toBe(2);
  });

  it('counts several entries on one day once and crosses month boundaries', () => {
    const firstOfMarch = at(2, 1, 9);
    const entries = [entry('a', at(2, 1, 8)), entry('b', at(2, 1, 0)), entry('c', at(1, 28, 23)), entry('d', at(1, 27))];
    expect(dayStreak(entries, firstOfMarch)).toBe(3);
  });

  it('marks the day an entry was created as well as the day it was last used', () => {
    expect(dayStreak([entry('a', at(11, 7), at(11, 6))], NOW)).toBe(2);
  });
});
