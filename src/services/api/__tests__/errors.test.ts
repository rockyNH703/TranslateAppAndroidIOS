import { ApiError, isApiError, isRetryable, toUserFacingError, type ApiErrorCode } from '../errors';

const CASES: readonly [ApiErrorCode, string, boolean][] = [
  ['not_configured', 'Translation service not connected', false],
  ['network', 'No connection', true],
  ['timeout', 'Taking too long', true],
  ['rate_limited', 'Too many requests', true],
  ['unauthorized', 'Session expired', false],
  ['bad_request', 'Could not translate this', false],
  ['unsupported_language', 'Language not available yet', false],
  ['server', 'Service unavailable', true],
  ['bad_response', 'Unexpected answer', true],
  ['cancelled', 'Cancelled', true],
  ['unknown', 'Something went wrong', true],
];

describe('toUserFacingError', () => {
  it.each(CASES)('gives %s a calm title and a way out', (code, title, retryable) => {
    const copy = toUserFacingError(new ApiError(code, 'internal detail that must not be shown'));
    expect(copy.title).toBe(title);
    expect(copy.retryable).toBe(retryable);
    expect(copy.message.length).toBeGreaterThan(10);
    // House copy rules: no exclamation marks, never the internal message.
    expect(`${copy.title} ${copy.message}`).not.toMatch(/!|internal detail/);
  });

  it('treats anything that is not an ApiError as an unknown problem', () => {
    expect(toUserFacingError(new Error('boom')).title).toBe('Something went wrong');
    expect(toUserFacingError('a string').title).toBe('Something went wrong');
    expect(toUserFacingError(undefined).retryable).toBe(true);
  });
});

describe('isRetryable', () => {
  it.each(['network', 'timeout', 'server', 'rate_limited'] as const)('retries %s', (code) => {
    expect(isRetryable(new ApiError(code, 'x'))).toBe(true);
  });

  it.each(['unauthorized', 'bad_request', 'unsupported_language', 'not_configured', 'cancelled'] as const)(
    'does not retry %s',
    (code) => {
      expect(isRetryable(new ApiError(code, 'x'))).toBe(false);
    },
  );

  it('does not retry plain errors', () => {
    expect(isRetryable(new Error('x'))).toBe(false);
  });
});

describe('ApiError', () => {
  it('keeps status, retry delay, server code and cause', () => {
    const cause = new Error('socket hang up');
    const error = new ApiError('rate_limited', 'slow down', {
      status: 429,
      retryAfterMs: 3000,
      serverCode: 'rate_limited',
      cause,
    });
    expect(isApiError(error)).toBe(true);
    expect(error).toMatchObject({ name: 'ApiError', code: 'rate_limited', status: 429, retryAfterMs: 3000 });
    expect(error.serverCode).toBe('rate_limited');
    expect(error.cause).toBe(cause);
    expect(isApiError(new Error('x'))).toBe(false);
  });
});
