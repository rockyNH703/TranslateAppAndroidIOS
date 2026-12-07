import { useCredentials } from '../credentials';
import { REFRESH_MARGIN_MS, ensureSessionToken, invalidateSession, randomUuid } from '../gatewaySession';

jest.mock('@/config/env', () => ({
  appConfig: { apiMode: 'auto', apiBaseUrl: 'https://gateway.example.test', configError: null },
}));

const NOW = 1_800_000_000_000;

function sessionFetch(tokens: string[]) {
  const bodies: Record<string, unknown>[] = [];
  const fetchImpl = jest.fn(async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)));
    const token = tokens.shift() ?? 'extra';
    return {
      ok: true,
      status: 201,
      headers: { get: () => null },
      text: async () =>
        JSON.stringify({
          token,
          token_type: 'Bearer',
          expires_in: 900,
          expires_at: new Date(NOW + 900_000).toISOString(),
        }),
    } as unknown as Response;
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, bodies, calls: fetchImpl };
}

describe('gateway session', () => {
  beforeEach(() => useCredentials.setState({ status: 'ready', token: null, expiresAt: null }));

  it('creates a session with the install id and platform, then reuses it while valid', async () => {
    const { fetchImpl, bodies, calls } = sessionFetch(['tok-1']);
    await expect(ensureSessionToken(fetchImpl, NOW)).resolves.toBe('tok-1');
    await expect(ensureSessionToken(fetchImpl, NOW + 1_000)).resolves.toBe('tok-1');
    expect(calls).toHaveBeenCalledTimes(1);
    expect(bodies[0]).toMatchObject({ platform: 'ios' });
    expect(String(bodies[0]?.client_id)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(useCredentials.getState()).toMatchObject({ token: 'tok-1', expiresAt: NOW + 900_000 });
  });

  it('refreshes when less than a minute is left and keeps the same install id', async () => {
    const { fetchImpl, bodies } = sessionFetch(['tok-1', 'tok-2']);
    await ensureSessionToken(fetchImpl, NOW);
    const nearExpiry = NOW + 900_000 - REFRESH_MARGIN_MS + 1;
    await expect(ensureSessionToken(fetchImpl, nearExpiry)).resolves.toBe('tok-2');
    expect(bodies[1]?.client_id).toBe(bodies[0]?.client_id);
  });

  it('sends one request when several callers need a session at once', async () => {
    const { fetchImpl, calls } = sessionFetch(['tok-1']);
    const tokens = await Promise.all([ensureSessionToken(fetchImpl, NOW), ensureSessionToken(fetchImpl, NOW)]);
    expect(tokens).toEqual(['tok-1', 'tok-1']);
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it('forgets the token after it expired on the server', async () => {
    const { fetchImpl } = sessionFetch(['tok-1']);
    await ensureSessionToken(fetchImpl, NOW);
    await invalidateSession();
    expect(useCredentials.getState().token).toBeNull();
  });

  it('keeps a newer session when an older refused token is reported late', async () => {
    const { fetchImpl } = sessionFetch(['tok-1']);
    await ensureSessionToken(fetchImpl, NOW);
    await invalidateSession('tok-0');
    expect(useCredentials.getState().token).toBe('tok-1');
    await invalidateSession('tok-1');
    expect(useCredentials.getState().token).toBeNull();
  });

  it('never wipes a session started while an invalidation was still finishing', async () => {
    const { fetchImpl } = sessionFetch(['tok-1']);
    await ensureSessionToken(fetchImpl, NOW);
    let releaseDelete: () => void = () => undefined;
    jest
      .requireMock<{ deleteItemAsync: jest.Mock }>('expo-secure-store')
      .deleteItemAsync.mockImplementationOnce(() => new Promise<void>((done) => (releaseDelete = done)));
    const first = invalidateSession('tok-1');
    // While the keychain delete is still running, a concurrent 401 on the same token sees it gone and another
    // request starts a new session.
    await invalidateSession('tok-1');
    useCredentials.setState({ token: 'tok-2', expiresAt: NOW + 900_000 });
    releaseDelete();
    await first;
    expect(useCredentials.getState().token).toBe('tok-2');
  });

  it('builds version-4 UUIDs', () => {
    expect(randomUuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(randomUuid()).not.toBe(randomUuid());
  });
});
