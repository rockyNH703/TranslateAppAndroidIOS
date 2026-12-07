import { create } from 'zustand';

import { limits } from '@/theme/tokens';

interface DraftState {
  /** The text in the Translate tab's input; other screens (voice, history) hand text over through it. */
  text: string;
  setText: (text: string) => void;
  clear: () => void;
}

export const useDraft = create<DraftState>()((set) => ({
  text: '',
  setText: (text) => set({ text: text.slice(0, limits.maxInputChars) }),
  clear: () => set({ text: '' }),
}));
