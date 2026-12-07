import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { LanguageCode } from '@/services/api/types';
import { kvStorage } from '@/services/storage/kv';
import { limits } from '@/theme/tokens';
import { createId } from '@/utils/id';
import { normalizeForMatch } from '@/utils/text';

import { useSettings } from './settings';

export type HistoryKind = 'text' | 'voice' | 'conversation';

export interface ConversationTurn {
  id: string;
  speaker: 'me' | 'them';
  source: LanguageCode;
  target: LanguageCode;
  sourceText: string;
  translatedText: string;
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  kind: HistoryKind;
  source: LanguageCode;
  target: LanguageCode;
  sourceText: string;
  translatedText: string;
  pronunciation?: string;
  detected?: boolean;
  isDemo: boolean;
  createdAt: number;
  updatedAt: number;
  turns?: ConversationTurn[];
}

export type RecordInput = Omit<HistoryEntry, 'id' | 'createdAt' | 'updatedAt'>;

/** A typed phrase that keeps growing (or is corrected) within this window updates one entry instead of adding many. */
export const MERGE_WINDOW_MS = 2 * 60_000;

function isContinuation(previous: string, next: string): boolean {
  const a = normalizeForMatch(previous);
  const b = normalizeForMatch(next);
  return a.length > 0 && b.length > 0 && (a.startsWith(b) || b.startsWith(a));
}

/** Pure merge rule, unit-tested: newest first, de-duplicated, capped. */
export function mergeIntoHistory(
  entries: readonly HistoryEntry[],
  input: RecordInput,
  now: number,
  makeId: () => string = () => createId('h'),
): HistoryEntry[] {
  const sourceText = input.sourceText.trim();
  if (!sourceText || !input.translatedText.trim()) return [...entries];

  const latest = entries[0];
  if (
    latest &&
    input.kind === 'text' &&
    latest.kind === 'text' &&
    latest.source === input.source &&
    latest.target === input.target &&
    now - latest.updatedAt < MERGE_WINDOW_MS &&
    isContinuation(latest.sourceText, sourceText)
  ) {
    return [{ ...latest, ...input, sourceText, updatedAt: now }, ...entries.slice(1)];
  }

  if (input.kind !== 'conversation') {
    const needle = normalizeForMatch(sourceText);
    const index = entries.findIndex(
      (entry) =>
        entry.kind === input.kind &&
        entry.source === input.source &&
        entry.target === input.target &&
        normalizeForMatch(entry.sourceText) === needle,
    );
    if (index >= 0) {
      const existing = entries[index];
      return [{ ...existing, ...input, sourceText, updatedAt: now }, ...entries.filter((_, i) => i !== index)];
    }
  }

  const entry: HistoryEntry = { ...input, id: makeId(), sourceText, createdAt: now, updatedAt: now };
  return [entry, ...entries].slice(0, limits.historyMax);
}

interface HistoryState {
  entries: HistoryEntry[];
  /** Respects the "Save history" setting; returns the stored entry, if any. */
  record: (input: RecordInput) => HistoryEntry | null;
  remove: (id: string) => void;
  clear: () => void;
}

export const useHistory = create<HistoryState>()(
  persist(
    (set, get) => ({
      entries: [],
      record: (input) => {
        if (!useSettings.getState().saveHistory) return null;
        const entries = mergeIntoHistory(get().entries, input, Date.now());
        set({ entries });
        return entries[0] ?? null;
      },
      remove: (id) => set({ entries: get().entries.filter((entry) => entry.id !== id) }),
      clear: () => set({ entries: [] }),
    }),
    {
      name: 'history',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: (state) => ({ entries: state.entries }),
    },
  ),
);

export function getHistoryEntry(id: string): HistoryEntry | undefined {
  return useHistory.getState().entries.find((entry) => entry.id === id);
}

export interface HistorySection {
  key: string;
  title: string;
  data: HistoryEntry[];
}

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

const DAY_MS = 86_400_000;

/** "Today", "Yesterday", then the weekday for this week, then a short date. */
export function groupHistoryByDay(entries: readonly HistoryEntry[], now: number = Date.now()): HistorySection[] {
  const today = startOfDay(now);
  const sections: HistorySection[] = [];
  for (const entry of entries) {
    const day = startOfDay(entry.updatedAt);
    const key = String(day);
    let section = sections.find((item) => item.key === key);
    if (!section) {
      const diff = Math.round((today - day) / DAY_MS);
      const title =
        diff <= 0
          ? 'Today'
          : diff === 1
            ? 'Yesterday'
            : diff < 7
              ? new Date(day).toLocaleDateString(undefined, { weekday: 'long' })
              : new Date(day).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
      section = { key, title, data: [] };
      sections.push(section);
    }
    section.data.push(entry);
  }
  return sections;
}
