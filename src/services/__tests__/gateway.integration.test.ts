/**
 * Live contract test against a running TranslateApp gateway (contract v1). Opt-in:
 *   GATEWAY_URL=http://localhost:8787 npx jest src/services/__tests__/gateway.integration.test.ts
 * It exercises the app's real session and adapter code over the network; the gateway holds the provider key.
 */
import { ApiError } from '../api/errors';
import { createHttpTranslationService } from '../api/httpTranslationService';
import { useCredentials } from '../credentials';
import { ensureSessionToken } from '../gatewaySession';
import { asrSocketUrl, connectAsr, type AsrEnd, type WebSocketFactory } from '../speech/asrSocket';
import { FRAME_SAMPLES, toMono16k } from '../speech/pcm';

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
            arrayBuffer: async () => bytes.buffer,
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

  async function tts(body: object): Promise<Response> {
    const token = await ensureSessionToken(fetchImpl);
    return fetchImpl(`${GATEWAY_URL}/v1/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  }

  it('speaks a sentence as MP3 audio and names the voice', async () => {
    const response = await tts({ text: 'Good morning.', language: 'en' });
    expect(response.status).toBe(200);
    expect(response.headers.get('X-Voice')).toBeTruthy();
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(bytes.length).toBeGreaterThan(1000);
    // MP3: an ID3 tag or an MPEG frame sync.
    expect(bytes[0] === 0x49 || (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0)).toBe(true);
  }, 60_000);

  it('transcribes streamed PCM through the realtime recognizer', async () => {
    const response = await tts({ text: 'Where is the train station?', language: 'en', format: 'wav' });
    expect(response.status).toBe(200);
    const pcm = pcmFromWav(await response.arrayBuffer());
    // Trailing second of silence so the provider can end the utterance.
    const audio = new Int16Array(pcm.length + 16_000);
    audio.set(pcm);

    const token = await ensureSessionToken(fetchImpl);
    const finals: string[] = [];
    const partials: string[] = [];
    const ended = new Promise<AsrEnd>((resolve) => {
      const connection = connectAsr({
        url: asrSocketUrl(GATEWAY_URL ?? '', 'en'),
        token,
        WebSocketImpl: jest.requireActual<WebSocketFactory>('ws'),
        handlers: {
          onOpen: () => {
            // Real-time pace: one 100 ms frame per 100 ms, then commit.
            let offset = 0;
            const timer = setInterval(() => {
              if (offset >= audio.length) {
                clearInterval(timer);
                connection.finish();
                return;
              }
              connection.sendAudio(audio.slice(offset, offset + FRAME_SAMPLES));
              offset += FRAME_SAMPLES;
            }, 100);
          },
          onPartial: (text) => partials.push(text),
          onFinal: (text) => finals.push(text),
          onEnd: resolve,
        },
        finishTimeoutMs: 8_000,
      });
    });
    const end = await ended;
    expect(end.failure).toBeNull();
    expect(partials.length).toBeGreaterThan(0);
    expect(finals.join(' ').toLowerCase()).toMatch(/train|station/);
  }, 90_000);

  it("accepts the Origin header React Native's WebSocket sends", async () => {
    // RN 0.88 Android (WebSocketModule.getDefaultOrigin) and iOS (SocketRocket) send the socket URL's own origin,
    // ws→http / wss→https, e.g. ws://localhost:8787 → "http://localhost:8787". The `ws` client above sends none.
    const url = new URL(asrSocketUrl(GATEWAY_URL ?? '', 'en'));
    const origin = `${url.protocol === 'wss:' ? 'https' : 'http'}://${url.host}`;
    const Ws = jest.requireActual<new (url: string, protocols: string[], options: object) => WebSocket>('ws');
    const token = await ensureSessionToken(fetchImpl);
    const status = await new Promise<string>((resolve) => {
      const socket = new Ws(url.toString(), ['verba.v1', `bearer.${token}`], { origin });
      socket.onopen = () => {
        socket.close(1000);
        resolve('open');
      };
      socket.onerror = (event) => resolve(`refused: ${String((event as { message?: string }).message ?? event.type)}`);
    });
    expect(status).toBe('open');
  }, 30_000);
});

/** WAV (PCM16) body → mono 16 kHz samples. */
function pcmFromWav(buffer: ArrayBuffer): Int16Array {
  const view = new DataView(buffer);
  let offset = 12;
  let sampleRate = 0;
  let channels = 1;
  while (offset + 8 <= view.byteLength) {
    const id = String.fromCharCode(...new Uint8Array(buffer, offset, 4));
    const size = view.getUint32(offset + 4, true);
    if (id === 'fmt ') {
      channels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      expect(view.getUint16(offset + 22, true)).toBe(16);
    } else if (id === 'data') {
      const end = Math.min(view.byteLength, offset + 8 + size);
      return toMono16k(buffer.slice(offset + 8, end - ((end - offset - 8) % 2)), sampleRate, channels);
    }
    offset += 8 + size + (size % 2);
  }
  throw new Error('No PCM data in the WAV body');
}
