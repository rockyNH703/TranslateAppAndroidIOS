import { openDatabaseAsync } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import type { StateStorage } from 'zustand/middleware';

/** The database file behind expo-sqlite/kv-store's default export. */
const KV_DATABASE = 'ExpoSQLiteStorage';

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

/**
 * Deletes every stored value, then rebuilds the database file: a DELETE only marks pages free, so without VACUUM the
 * erased history would stay readable in the file (SEC-CB2-007).
 */
export async function clearAllStorage(): Promise<void> {
  await Storage.clear();
  // Its own connection: closing the cached one would break the kv-store, and VACUUM needs no statement in progress.
  const database = await openDatabaseAsync(KV_DATABASE, { useNewConnection: true });
  try {
    // expo-sqlite sets no busy timeout; without one a brief lock from the kv-store fails the VACUUM at once.
    await database.execAsync('PRAGMA busy_timeout = 3000; VACUUM;');
  } finally {
    await database.closeAsync();
  }
}
