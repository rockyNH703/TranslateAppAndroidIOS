/**
 * Live contract test against a running TranslateApp gateway (contract v1). Opt-in:
 *   GATEWAY_URL=http://localhost:8787 npx jest src/services/__tests__/gateway.integration.test.ts
 * It exercises the app's real session and adapter code over the network; the gateway holds the provider key.
 */
import { ApiError } from '../api/errors';
import { createHttpTranslationService } from '../api/httpTranslationService';
import { useCredentials } from '../credentials';
import { ensureSessionToken } from '../gatewaySession';

const GATEWAY_URL = process.env.GATEWAY_URL;

jest.mock('@/config/env', () => ({
  appConfig: { apiMode: 'auto', apiBaseUrl: process.env.GATEWAY_URL ?? null, configError: null },
}));

const describeLive = GATEWAY_URL ? describe : describe.skip;

/** The slice of Node's IncomingMessage this test reads (avoids pulling Node types into the app's tsconfig). */
interface NodeResponse {
  statusCode?: number;
  headers: Record<string, string | string[] | undefined>;
  on(event: 'data', listener: (chunk: Uint8Array) => void): void;
  on(event: 'end', listener: () => void): void;
}

/**
 * The React Native Jest environment replaces global fetch, so the live test talks to the network through Node's
 * own http module (enough of fetch for requestJson: status, ok, headers.get, text).
 */
const nodeFetch = ((input: string, init: RequestInit = {}) =>
  new Promise((resolve, reject) => {
    const url = new URL(input);
    const transport = url.protocol === 'https:' ? jest.requireActual('node:https') : jest.requireActual('node:http');
    const request = transport.request(
      url,
      { method: init.method ?? 'GET', headers: init.headers as Record<string, string> },
      (response: NodeResponse) => {
        const chunks: Uint8Array[] = [];
        response.on('data', (chunk) => chunks.push(chunk));
        response.on('end', () => {
          const status = response.statusCode ?? 0;
          const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
          let offset = 0;
          for (const chunk of chunks) {
            bytes.set(chunk, offset);
            offset += chunk.length;
          }
          resolve({
            ok: status >= 200 && status < 300,
            status,
            headers: { get: (name: string) => (response.headers[name.toLowerCase()] as string | undefined) ?? null },
            text: async () => new TextDecoder().decode(bytes),
          } as unknown as Response);
        });
      },
    );
    request.on('error', reject);
    init.signal?.addEventListener('abort', () => request.destroy(new Error('aborted')));
    if (init.body) request.write(String(init.body));
    request.end();
  })) as unknown as typeof fetch;

describeLive('gateway contract v1 (live)', () => {
  const config = { apiMode: 'auto' as const, apiBaseUrl: GATEWAY_URL ?? null, configError: null };
  const fetchImpl = nodeFetch;
  const service = createHttpTranslationService(config, { getToken: () => ensureSessionToken(fetchImpl), fetchImpl });

  beforeAll(() => useCredentials.setState({ status: 'ready', token: null, expiresAt: null }));

  it('creates a session token', async () => {
    const token = await ensureSessionToken(fetchImpl);
    expect(token.length).toBeGreaterThan(10);
    expect(useCredentials.getState().expiresAt).toBeGreaterThan(Date.now());
  });

  it('lists translatable languages in app codes', async () => {
    const languages = await service.listLanguages();
    const codes = (languages ?? []).map((language) => language.code);
    expect(codes).toEqual(expect.arrayContaining(['en', 'es', 'pt-BR', 'zh-Hans']));
  });

  it('translates with an explicit source', async () => {
    const result = await service.translate({ text: 'Good morning', source: 'en', target: 'es' });
    expect(result.isDemo).toBe(false);
    expect(result.target).toBe('es');
    expect(result.text.toLowerCase()).toContain('buenos');
  });

  it('translates with auto-detect and accepts app language codes', async () => {
    const result = await service.translate({ text: 'Where is the train station?', source: 'auto', target: 'pt-BR' });
    expect(result.text.length).toBeGreaterThan(0);
    expect(result.target).toBe('pt-BR');
    expect(['auto', 'en']).toContain(result.source);
  });

  it('reports an unsupported language as such', async () => {
    const error = await service.translate({ text: 'Hello', source: 'en', target: 'ja' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe('unsupported_language');
  });
});
