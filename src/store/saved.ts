import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { LanguageCode } from '@/services/api/types';
import { kvStorage } from '@/services/storage/kv';
import { createId } from '@/utils/id';
import { normalizeForMatch } from '@/utils/text';

export interface SavedPhrase {
  id: string;
  /** source|target|normalised source text: one saved copy per phrase and pair. */
  key: string;
  source: LanguageCode;
  target: LanguageCode;
  sourceText: string;
  translatedText: string;
  pronunciation?: string;
  createdAt: number;
  phrasebookId: string | null;
}

export interface Phrasebook {
  id: string;
  title: string;
  /** The language this phrasebook collects phrases in (the target side). */
  language: LanguageCode;
  createdAt: number;
}

export type SaveInput = Pick<SavedPhrase, 'source' | 'target' | 'sourceText' | 'translatedText' | 'pronunciation'>;

export const PHRASEBOOK_TITLE_MAX = 40;

export function phraseKey(source: LanguageCode, target: LanguageCode, sourceText: string): string {
  return `${source}|${target}|${normalizeForMatch(sourceText)}`;
}

interface SavedState {
  phrases: SavedPhrase[];
  phrasebooks: Phrasebook[];
  /** Saves or un-saves; returns true when the phrase is now saved. */
  toggle: (input: SaveInput, phrasebookId?: string | null) => boolean;
  remove: (id: string) => void;
  movePhrase: (id: string, phrasebookId: string | null) => void;
  /** Returns null when the title is empty after trimming. */
  createPhrasebook: (title: string, language: LanguageCode) => Phrasebook | null;
  renamePhrasebook: (id: string, title: string) => void;
  /** Deletes the phrasebook; its phrases stay saved, unfiled. */
  deletePhrasebook: (id: string) => void;
  clear: () => void;
}

function cleanTitle(title: string): string {
  return title.trim().replace(/\s+/g, ' ').slice(0, PHRASEBOOK_TITLE_MAX);
}

export const useSaved = create<SavedState>()(
  persist(
    (set, get) => ({
      phrases: [],
      phrasebooks: [],

      toggle: (input, phrasebookId = null) => {
        const key = phraseKey(input.source, input.target, input.sourceText);
        const { phrases } = get();
        if (phrases.some((phrase) => phrase.key === key)) {
          set({ phrases: phrases.filter((phrase) => phrase.key !== key) });
          return false;
        }
        const phrase: SavedPhrase = {
          ...input,
          sourceText: input.sourceText.trim(),
          id: createId('p'),
          key,
          createdAt: Date.now(),
          phrasebookId,
        };
        set({ phrases: [phrase, ...phrases] });
        return true;
      },

      remove: (id) => set({ phrases: get().phrases.filter((phrase) => phrase.id !== id) }),

      movePhrase: (id, phrasebookId) =>
        set({ phrases: get().phrases.map((phrase) => (phrase.id === id ? { ...phrase, phrasebookId } : phrase)) }),

      createPhrasebook: (title, language) => {
        const clean = cleanTitle(title);
        if (!clean) return null;
        const phrasebook: Phrasebook = { id: createId('b'), title: clean, language, createdAt: Date.now() };
        set({ phrasebooks: [phrasebook, ...get().phrasebooks] });
        return phrasebook;
      },

      renamePhrasebook: (id, title) => {
        const clean = cleanTitle(title);
        if (!clean) return;
        set({ phrasebooks: get().phrasebooks.map((book) => (book.id === id ? { ...book, title: clean } : book)) });
      },

      deletePhrasebook: (id) =>
        set({
          phrasebooks: get().phrasebooks.filter((book) => book.id !== id),
          phrases: get().phrases.map((phrase) => (phrase.phrasebookId === id ? { ...phrase, phrasebookId: null } : phrase)),
        }),

      clear: () => set({ phrases: [], phrasebooks: [] }),
    }),
    {
      name: 'saved',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: (state) => ({ phrases: state.phrases, phrasebooks: state.phrasebooks }),
    },
  ),
);

export function useIsSaved(source: LanguageCode, target: LanguageCode, sourceText: string): boolean {
  const key = phraseKey(source, target, sourceText);
  return useSaved((state) => state.phrases.some((phrase) => phrase.key === key));
}
