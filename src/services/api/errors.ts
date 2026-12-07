export type ApiErrorCode =
  | 'not_configured'
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'unauthorized'
  | 'rate_limited'
  | 'bad_request'
  | 'unsupported_language'
  | 'server'
  | 'bad_response'
  | 'unknown';

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status?: number;
  readonly retryAfterMs?: number;
  /** The backend's own error code, when its error body carried one (e.g. "unsupported_language"). */
  readonly serverCode?: string;

  constructor(
    code: ApiErrorCode,
    message: string,
    options: { status?: number; retryAfterMs?: number; serverCode?: string; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'ApiError';
    this.code = code;
    this.status = options.status;
    this.retryAfterMs = options.retryAfterMs;
    this.serverCode = options.serverCode;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

const RETRYABLE: ReadonlySet<ApiErrorCode> = new Set(['network', 'timeout', 'server', 'rate_limited']);

export function isRetryable(error: unknown): boolean {
  return isApiError(error) && RETRYABLE.has(error.code);
}

export interface UserFacingError {
  title: string;
  message: string;
  retryable: boolean;
}

/** Plain, calm copy that names the problem and the way out (no codes, no exclamation marks). */
export function toUserFacingError(error: unknown): UserFacingError {
  const code: ApiErrorCode = isApiError(error) ? error.code : 'unknown';
  switch (code) {
    case 'not_configured':
      return {
        title: 'Translation service not connected',
        message: 'This build is not connected to the TranslateApp service yet.',
        retryable: false,
      };
    case 'network':
      return { title: 'No connection', message: 'Check your internet connection and try again.', retryable: true };
    case 'timeout':
      return {
        title: 'Taking too long',
        message: 'The translation service did not answer in time. Try again.',
        retryable: true,
      };
    case 'rate_limited':
      return { title: 'Too many requests', message: 'Wait a moment, then try again.', retryable: true };
    case 'unauthorized':
      return {
        title: 'Session expired',
        message: 'The translation service needs a new session. Try again in a moment.',
        retryable: false,
      };
    case 'bad_request':
      return {
        title: 'Could not translate this',
        message: 'The text or language pair was not accepted.',
        retryable: false,
      };
    case 'unsupported_language':
      return {
        title: 'Language not available yet',
        message: 'The translation service does not support this language pair. Choose another language.',
        retryable: false,
      };
    case 'server':
      return {
        title: 'Service unavailable',
        message: 'The translation service had a problem. Try again shortly.',
        retryable: true,
      };
    case 'bad_response':
      return {
        title: 'Unexpected answer',
        message: 'The translation service sent a response this app could not read.',
        retryable: true,
      };
    case 'cancelled':
      return { title: 'Cancelled', message: 'The request was cancelled.', retryable: true };
    default:
      return {
        title: 'Something went wrong',
        message: 'Try again. If it keeps happening, restart the app.',
        retryable: true,
      };
  }
}
