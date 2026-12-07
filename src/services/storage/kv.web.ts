import type { StateStorage } from 'zustand/middleware';

/** Web build (used for visual QA only): localStorage keeps the same synchronous-read contract as native. */
export const kvStorage: StateStorage = {
  getItem: (key) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(key)),
  setItem: (key, value) => {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  },
  removeItem: (key) => {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  },
};

export async function clearAllStorage(): Promise<void> {
  if (typeof localStorage !== 'undefined') localStorage.clear();
}
