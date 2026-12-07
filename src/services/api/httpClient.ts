import type { ZodType } from 'zod';

import { ownValue } from '@/utils/ownValue';

import { ApiError } from './errors';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface JsonRequest<T> {
  baseUrl: string;
  path: string;
  method?: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Every response is validated: the backend is external input. */
  schema: ZodType<T>;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_TIMEOUT_MS = 15_000;

export function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

interface ErrorDetails {
  code?: string;
  message?: string;
  /** Seconds, from the gateway's error envelope. */
  retryAfter?: number;
}

/** Reads a `{ "error": { "code", "message" } }` body when the server sends one; never throws. */
async function readErrorDetails(response: Response): Promise<ErrorDetails> {
  try {
    const parsed: unknown = JSON.parse(await response.text());
    if (parsed && typeof parsed === 'object' && 'error' in parsed) {
      const error = (parsed as { error: unknown }).error;
      if (error && typeof error === 'object') {
        const { code, message, retry_after: retryAfter } = error as Record<string, unknown>;
        return {
          code: typeof code === 'string' ? code : undefined,
          message: typeof message === 'string' ? message : undefined,
          retryAfter: typeof retryAfter === 'number' ? retryAfter : undefined,
        };
      }
    }
  } catch {
    // Not JSON: the status code alone decides the error.
  }
  return {};
}

/** Gateway error codes (contract v1) mapped onto the app's error categories. */
const SERVER_CODE_MAP: Readonly<Record<string, ApiError['code']>> = {
  unsupported_language: 'unsupported_language',
  unauthorized: 'unauthorized',
  token_expired: 'unauthorized',
  rate_limited: 'rate_limited',
  busy: 'server',
  upstream_unavailable: 'server',
  internal_error: 'server',
  upstream_timeout: 'timeout',
  payload_too_large: 'bad_request',
  bad_request: 'bad_request',
  not_found: 'bad_request',
};

function errorForStatus(status: number, retryAfterHeader: string | null, details: ErrorDetails = {}): ApiError {
  const message = details.message ?? `HTTP ${status}`;
  const retryAfterMs =
    parseRetryAfter(retryAfterHeader) ?? (details.retryAfter !== undefined ? details.retryAfter * 1000 : undefined);
  const options = { status, serverCode: details.code, retryAfterMs };
  const mapped = details.code ? ownValue(SERVER_CODE_MAP, details.code) : undefined;
  if (mapped) return new ApiError(mapped, message, options);
  if (status === 401 || status === 403) return new ApiError('unauthorized', message, options);
  if (status === 408) return new ApiError('timeout', message, options);
  if (status === 429) return new ApiError('rate_limited', message, options);
  if (status >= 500) return new ApiError('server', message, options);
  return new ApiError('bad_request', message, options);
}

/**
 * JSON over fetch with a timeout, caller cancellation, status mapping and schema validation.
 * Errors are always `ApiError`, so screens can map them to user-facing copy.
 */
export async function requestJson<T>(request: JsonRequest<T>): Promise<T> {
  const {
    baseUrl,
    path,
    method = 'GET',
    body,
    headers,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    schema,
    fetchImpl = fetch,
  } = request;

  if (signal?.aborted) throw new ApiError('cancelled', 'Request cancelled before it started');

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener('abort', forwardAbort);

  try {
    let response: Response;
    try {
      response = await fetchImpl(joinUrl(baseUrl, path), {
        method,
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (cause) {
      if (timedOut) throw new ApiError('timeout', `No response within ${timeoutMs} ms`, { cause });
      if (signal?.aborted) throw new ApiError('cancelled', 'Request cancelled', { cause });
      throw new ApiError('network', 'Network request failed', { cause });
    }

    if (!response.ok) {
      throw errorForStatus(response.status, response.headers.get('Retry-After'), await readErrorDetails(response));
    }

    let payload: unknown;
    try {
      const text = await response.text();
      payload = text.length === 0 ? null : JSON.parse(text);
    } catch (cause) {
      if (timedOut) throw new ApiError('timeout', `Response not finished within ${timeoutMs} ms`, { cause });
      throw new ApiError('bad_response', 'Response was not valid JSON', { status: response.status, cause });
    }

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError('bad_response', 'Response did not match the expected shape', {
        status: response.status,
        cause: parsed.error,
      });
    }
    return parsed.data;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', forwardAbort);
  }
}
