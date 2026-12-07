import { z } from 'zod';

import { isRetryable, toUserFacingError } from '../errors';
import { joinUrl, requestJson } from '../httpClient';

const schema = z.object({ ok: z.boolean() });

interface FakeResponseInit {
  status?: number;
  body?: string;
  headers?: Record<string, string>;
}

function fakeResponse({ status = 200, body = '{"ok":true}', headers = {} }: FakeResponseInit = {}): Response {
  const lower = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name: string) => lower[name.toLowerCase()] ?? null },
    text: async () => body,
  } as unknown as Response;
}

const BASE = 'https://api.example.test';

describe('joinUrl', () => {
  it('joins without doubled or missing slashes', () => {
    expect(joinUrl('https://api.example.test/', '/v1/items')).toBe('https://api.example.test/v1/items');
    expect(joinUrl('https://api.example.test', 'v1/items')).toBe('https://api.example.test/v1/items');
  });
});

describe('requestJson', () => {
  it('sends JSON and returns the validated payload', async () => {
    const fetchImpl = jest.fn(async () => fakeResponse());
    const data = await requestJson({ baseUrl: BASE, path: '/echo', method: 'POST', body: { a: 1 }, schema, fetchImpl });
    expect(data).toEqual({ ok: true });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.example.test/echo');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it.each([
    [401, 'unauthorized'],
    [403, 'unauthorized'],
    [404, 'bad_request'],
    [408, 'timeout'],
    [422, 'bad_request'],
    [500, 'server'],
    [503, 'server'],
  ])('maps HTTP %i to %s', async (status, code) => {
    const fetchImpl = jest.fn(async () => fakeResponse({ status }));
    await expect(requestJson({ baseUrl: BASE, path: '/x', schema, fetchImpl })).rejects.toMatchObject({ code, status });
  });

  it('reads Retry-After on 429', async () => {
    const fetchImpl = jest.fn(async () => fakeResponse({ status: 429, headers: { 'Retry-After': '2' } }));
    await expect(requestJson({ baseUrl: BASE, path: '/x', schema, fetchImpl })).rejects.toMatchObject({
      code: 'rate_limited',
      retryAfterMs: 2000,
    });
  });

  it('rejects responses that are not JSON or do not match the schema', async () => {
    const notJson = jest.fn(async () => fakeResponse({ body: '<html>' }));
    await expect(requestJson({ baseUrl: BASE, path: '/x', schema, fetchImpl: notJson })).rejects.toMatchObject({
      code: 'bad_response',
    });
    const wrongShape = jest.fn(async () => fakeResponse({ body: '{"ok":"yes"}' }));
    await expect(requestJson({ baseUrl: BASE, path: '/x', schema, fetchImpl: wrongShape })).rejects.toMatchObject({
      code: 'bad_response',
    });
  });

  it('reports a network failure', async () => {
    const fetchImpl = jest.fn(async () => {
      throw new TypeError('Network request failed');
    });
    await expect(requestJson({ baseUrl: BASE, path: '/x', schema, fetchImpl })).rejects.toMatchObject({ code: 'network' });
  });

  it('times out when the server does not answer', async () => {
    const fetchImpl = jest.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await expect(
      requestJson({ baseUrl: BASE, path: '/slow', schema, fetchImpl: fetchImpl as unknown as typeof fetch, timeoutMs: 20 }),
    ).rejects.toMatchObject({ code: 'timeout' });
  });

  it('honours caller cancellation', async () => {
    const controller = new AbortController();
    const fetchImpl = jest.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    const pending = requestJson({
      baseUrl: BASE,
      path: '/slow',
      schema,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      signal: controller.signal,
    });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });

    const before = new AbortController();
    before.abort();
    await expect(requestJson({ baseUrl: BASE, path: '/x', schema, signal: before.signal })).rejects.toMatchObject({
      code: 'cancelled',
    });
  });
});

describe('error helpers', () => {
  it('only retries transient failures', async () => {
    const fetchImpl = jest.fn(async () => fakeResponse({ status: 503 }));
    const serverError = await requestJson({ baseUrl: BASE, path: '/x', schema, fetchImpl }).catch((error: unknown) => error);
    expect(isRetryable(serverError)).toBe(true);
    const badRequest = await requestJson({
      baseUrl: BASE,
      path: '/x',
      schema,
      fetchImpl: jest.fn(async () => fakeResponse({ status: 400 })),
    }).catch((error: unknown) => error);
    expect(isRetryable(badRequest)).toBe(false);
    expect(isRetryable(new Error('plain'))).toBe(false);
  });

  it('turns any error into calm user-facing copy', () => {
    expect(toUserFacingError(new Error('boom'))).toMatchObject({ title: 'Something went wrong', retryable: true });
  });
});
