import * as SecureStore from 'expo-secure-store';

import { clearSession, isSessionValid, loadCredentials, saveSession, useCredentials } from '../credentials';

const NOW = 1_800_000_000_000;

describe('gateway session credentials', () => {
  afterEach(async () => {
    await clearSession();
    useCredentials.setState({ status: 'loading', token: null, expiresAt: null });
  });

  it('stores the session in the keychain and keeps it in memory', async () => {
    await saveSession('tok_abc', NOW + 60_000);
    expect(useCredentials.getState()).toMatchObject({ token: 'tok_abc', expiresAt: NOW + 60_000 });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
      'gateway.session',
      JSON.stringify({ token: 'tok_abc', expiresAt: NOW + 60_000 }),
      expect.objectContaining({ keychainAccessible: 'AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY' }),
    );
  });

  it('restores the session at launch and forgets it when cleared', async () => {
    await saveSession('tok_abc', null);
    useCredentials.setState({ status: 'loading', token: null, expiresAt: null });
    await loadCredentials();
    expect(useCredentials.getState()).toEqual({ status: 'ready', token: 'tok_abc', expiresAt: null });
    await clearSession();
    expect(useCredentials.getState().token).toBeNull();
  });

  it('ignores a corrupt stored entry', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('{not json');
    await loadCredentials();
    expect(useCredentials.getState()).toEqual({ status: 'ready', token: null, expiresAt: null });
  });

  it('degrades to demo mode when secure storage is unavailable', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('no keychain'));
    await loadCredentials();
    expect(useCredentials.getState()).toEqual({ status: 'unavailable', token: null, expiresAt: null });
  });

  it('treats expired sessions as invalid', () => {
    expect(isSessionValid({ token: 'tok', expiresAt: NOW + 1 }, NOW)).toBe(true);
    expect(isSessionValid({ token: 'tok', expiresAt: NOW - 1 }, NOW)).toBe(false);
    expect(isSessionValid({ token: 'tok', expiresAt: null }, NOW)).toBe(true);
    expect(isSessionValid({ token: null, expiresAt: null }, NOW)).toBe(false);
  });
});
