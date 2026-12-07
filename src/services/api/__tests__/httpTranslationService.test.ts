import type { AppConfig } from '@/config/env';

import { createHttpTranslationService, fromProviderLanguage } from '../httpTranslationService';
import { resolveServiceMode } from '../translationService';

const config: AppConfig = { apiMode: 'auto', apiBaseUrl: 'https://gateway.example.test', configError: null };
const TOKEN = 'session-token-for-tests';

interface Call {
  url: string;
  init: RequestInit;
}

type Reply = { status: number; body: unknown };

/** Fake fetch answering each call with the next queued reply. */
function fakeFetch(...replies: Reply[]) {
  const calls: Call[] = [];
  const fetchImpl = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const reply = replies.shift() ?? { status: 500, body: {} };
    return {
      ok: reply.status >= 200 && reply.status < 300,
      status: reply.status,
      headers: { get: () => null },
      text: async () => JSON.stringify(reply.body),
    } as unknown as Response;
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, calls };
}

const ok = (body: unknown): Reply => ({ status: 200, body });

describe('gateway adapter (contract v1)', () => {
  it('posts text, target and source with the bearer token and maps the answer', async () => {
    const { fetchImpl, calls } = fakeFetch(
      ok({ translation: 'Bom dia', source: 'en', target: 'pt', numbers_verified: true, characters: 12 }),
    );
    const service = createHttpTranslationService(config, { getToken: async () => TOKEN, fetchImpl });
    const result = await service.translate({ text: ' Good morning ', source: 'en', target: 'pt-BR' });

    expect(result).toEqual({ text: 'Bom dia', source: 'en', target: 'pt-BR', detected: false, isDemo: false });
    expect(calls[0]?.url).toBe('https://gateway.example.test/v1/translate');
    expect(calls[0]?.init.method).toBe('POST');
    // App codes go to the gateway as-is; it maps them to provider codes.
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ text: 'Good morning', source: 'en', target: 'pt-BR' });
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe(`Bearer ${TOKEN}`);
    expect(headers['X-NH-GPU-Key']).toBeUndefined();
  });

  it('omits the source when auto-detecting and keeps "auto" when no language is reported', async () => {
    const { fetchImpl, calls } = fakeFetch(ok({ translation: 'Buenos días', source: null, target: 'es' }));
    const service = createHttpTranslationService(config, { getToken: async () => TOKEN, fetchImpl });
    const result = await service.translate({ text: 'Good morning', source: 'auto', target: 'es' });
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ text: 'Good morning', target: 'es' });
    expect(result).toMatchObject({ source: 'auto', detected: false, text: 'Buenos días' });
  });

  it('refreshes the session once after token_expired and retries', async () => {
    const { fetchImpl, calls } = fakeFetch(
      { status: 401, body: { error: { code: 'token_expired', message: 'expired' } } },
      ok({ translation: 'Hola', source: 'en', target: 'es' }),
    );
    const tokens = ['old-token', 'new-token'];
    const onTokenExpired = jest.fn(async () => undefined);
    const service = createHttpTranslationService(config, {
      getToken: async () => tokens.shift() ?? 'none',
      onTokenExpired,
      fetchImpl,
    });
    const result = await service.translate({ text: 'Hello', source: 'en', target: 'es' });
    expect(result.text).toBe('Hola');
    expect(onTokenExpired).toHaveBeenCalledTimes(1);
    expect((calls[1]?.init.headers as Record<string, string>).Authorization).toBe('Bearer new-token');
  });

  it.each([
    [400, 'unsupported_language', 'unsupported_language'],
    [401, 'unauthorized', 'unauthorized'],
    [413, 'payload_too_large', 'bad_request'],
    [429, 'rate_limited', 'rate_limited'],
    [503, 'busy', 'server'],
    [502, 'upstream_unavailable', 'server'],
    [504, 'upstream_timeout', 'timeout'],
  ])('maps HTTP %i %s to the app error %s', async (status, serverCode, code) => {
    // Twice: a 401 is retried once with a new session before it is reported.
    const reply = { status, body: { error: { code: serverCode, message: 'x', retry_after: 3 } } };
    const { fetchImpl } = fakeFetch(reply, reply);
    const service = createHttpTranslationService(config, {
      getToken: async () => TOKEN,
      onTokenExpired: async () => undefined,
      fetchImpl,
    });
    await expect(service.translate({ text: 'Hello', source: 'en', target: 'es' })).rejects.toMatchObject({
      code,
      serverCode,
      status,
      retryAfterMs: 3000,
    });
  });

  it('starts a new session once when the gateway rejects the token (plain 401), then retries', async () => {
    const { fetchImpl, calls } = fakeFetch(
      { status: 401, body: { error: { code: 'unauthorized', message: 'Invalid session token.' } } },
      ok({ translation: 'Hola', source: 'en', target: 'es' }),
    );
    const onTokenExpired = jest.fn(async () => undefined);
    const service = createHttpTranslationService(config, { getToken: async () => TOKEN, onTokenExpired, fetchImpl });
    await expect(service.translate({ text: 'Hello', source: 'en', target: 'es' })).resolves.toMatchObject({
      text: 'Hola',
    });
    expect(onTokenExpired).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2);
  });

  it('does not call the network without a gateway URL', async () => {
    const { fetchImpl } = fakeFetch(ok({}));
    const noUrl = createHttpTranslationService({ ...config, apiBaseUrl: null }, { getToken: async () => TOKEN, fetchImpl });
    await expect(noUrl.translate({ text: 'Hello', source: 'en', target: 'es' })).rejects.toMatchObject({
      code: 'not_configured',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('lists only translatable languages, in app codes', async () => {
    const { fetchImpl } = fakeFetch(
      ok({
        data: [
          { code: 'en', name: 'English', translate: true, asr: null, tts: null },
          { code: 'pt', name: 'Portuguese (Brazilian)', translate: true, asr: null, tts: null },
          { code: 'zh', name: 'Chinese (Mandarin)', translate: true, asr: null, tts: null },
          { code: 'ta', name: 'Tamil', translate: false, asr: null, tts: null },
        ],
      }),
    );
    const service = createHttpTranslationService(config, { getToken: async () => TOKEN, fetchImpl });
    const languages = await service.listLanguages();
    expect(languages?.map((language) => language.code)).toEqual(['en', 'pt-BR', 'zh-Hans']);
  });

  it('maps provider codes back to app codes', () => {
    expect(fromProviderLanguage('pt')).toBe('pt-BR');
    expect(fromProviderLanguage('zh')).toBe('zh-Hans');
    expect(fromProviderLanguage('vi')).toBe('vi');
  });
});

describe('resolveServiceMode', () => {
  it('uses the gateway whenever its URL is configured, unless demo mode is forced', () => {
    expect(resolveServiceMode(config)).toBe('http');
    expect(resolveServiceMode({ ...config, apiBaseUrl: null })).toBe('mock');
    expect(resolveServiceMode({ ...config, apiMode: 'mock' })).toBe('mock');
  });
});
