import { create } from 'zustand';

import type { LanguageCode } from '@/services/api/types';
import { createId } from '@/utils/id';

import type { ConversationTurn } from './history';

export type Speaker = ConversationTurn['speaker'];

export interface PendingTurn {
  id: string;
  speaker: Speaker;
  sourceText: string;
  status: 'translating' | 'done' | 'failed';
  translatedText: string;
  error?: string;
  createdAt: number;
}

interface ConversationState {
  me: LanguageCode;
  them: LanguageCode;
  turns: PendingTurn[];
  /** Read the translation aloud for the other person as soon as it arrives. */
  autoSpeak: boolean;
  setLanguages: (me: LanguageCode, them: LanguageCode) => void;
  swapLanguages: () => void;
  setAutoSpeak: (value: boolean) => void;
  addTurn: (speaker: Speaker, sourceText: string) => PendingTurn;
  resolveTurn: (id: string, translatedText: string) => void;
  failTurn: (id: string, error: string) => void;
  reset: () => void;
}

/** Session state for the face-to-face screen (not persisted; finished sessions go to history). */
export const useConversation = create<ConversationState>()((set, get) => ({
  me: 'en',
  them: 'es',
  turns: [],
  autoSpeak: true,
  setLanguages: (me, them) => set({ me, them }),
  swapLanguages: () => set({ me: get().them, them: get().me }),
  setAutoSpeak: (autoSpeak) => set({ autoSpeak }),
  addTurn: (speaker, sourceText) => {
    const turn: PendingTurn = {
      id: createId('t'),
      speaker,
      sourceText: sourceText.trim(),
      status: 'translating',
      translatedText: '',
      createdAt: Date.now(),
    };
    set({ turns: [...get().turns, turn] });
    return turn;
  },
  resolveTurn: (id, translatedText) =>
    set({
      turns: get().turns.map((turn) => (turn.id === id ? { ...turn, status: 'done', translatedText } : turn)),
    }),
  failTurn: (id, error) =>
    set({ turns: get().turns.map((turn) => (turn.id === id ? { ...turn, status: 'failed', error } : turn)) }),
  reset: () => set({ turns: [] }),
}));

/** Converts finished turns into history turns (speaker languages resolved). */
export function toHistoryTurns(turns: readonly PendingTurn[], me: LanguageCode, them: LanguageCode): ConversationTurn[] {
  return turns
    .filter((turn) => turn.status === 'done')
    .map((turn) => ({
      id: turn.id,
      speaker: turn.speaker,
      source: turn.speaker === 'me' ? me : them,
      target: turn.speaker === 'me' ? them : me,
      sourceText: turn.sourceText,
      translatedText: turn.translatedText,
      createdAt: turn.createdAt,
    }));
}
