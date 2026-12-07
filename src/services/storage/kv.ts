import Storage from 'expo-sqlite/kv-store';
import type { StateStorage } from 'zustand/middleware';

/**
 * Persistent key-value storage for zustand stores (SQLite-backed, first-party Expo).
 * Reads are synchronous so stores hydrate before the first render (no flash of default state);
 * writes go through the async API so a large history save never blocks the JS thread.
 */
export const kvStorage: StateStorage = {
  getItem: (key) => Storage.getItemSync(key),
  setItem: (key, value) => Storage.setItem(key, value),
  removeItem: (key) => Storage.removeItem(key).then(() => undefined),
};

export async function clearAllStorage(): Promise<void> {
  await Storage.clear();
}
