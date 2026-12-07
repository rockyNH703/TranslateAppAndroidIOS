import { openDatabaseAsync } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';

import { clearAllStorage } from '../kv';

const open = openDatabaseAsync as jest.Mock;

describe('clearAllStorage', () => {
  beforeEach(() => open.mockClear());

  it('deletes every value, then vacuums the file on its own connection and closes it', async () => {
    await Storage.setItem('history', '{"entries":["secret"]}');
    const database = { execAsync: jest.fn(async () => {}), closeAsync: jest.fn(async () => {}) };
    open.mockResolvedValueOnce(database);

    await clearAllStorage();

    expect(await Storage.getItem('history')).toBeNull();
    expect(open).toHaveBeenCalledWith('ExpoSQLiteStorage', { useNewConnection: true });
    expect(database.execAsync).toHaveBeenCalledWith('PRAGMA busy_timeout = 3000; VACUUM;');
    expect(database.closeAsync).toHaveBeenCalled();
  });

  it('closes the connection and reports the failure when VACUUM fails', async () => {
    const database = {
      execAsync: jest.fn(async () => {
        throw new Error('database is locked');
      }),
      closeAsync: jest.fn(async () => {}),
    };
    open.mockResolvedValueOnce(database);

    await expect(clearAllStorage()).rejects.toThrow('database is locked');
    expect(database.closeAsync).toHaveBeenCalled();
  });
});
