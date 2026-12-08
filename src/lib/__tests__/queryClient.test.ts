import { ApiError } from '@/services/api/errors';

import { shouldRetryQuery } from '../queryClient';

describe('shouldRetryQuery', () => {
  it.each(['server', 'network'] as const)('retries %s once', (code) => {
    expect(shouldRetryQuery(0, new ApiError(code, 'x', { status: 502 }))).toBe(true);
    expect(shouldRetryQuery(1, new ApiError(code, 'x', { status: 502 }))).toBe(false);
  });

  it('never retries a timeout', () => {
    expect(shouldRetryQuery(0, new ApiError('timeout', 'x'))).toBe(false);
  });

  it('retries a short 429 but not an exhausted hourly budget', () => {
    expect(shouldRetryQuery(0, new ApiError('rate_limited', 'x', { retryAfterMs: 2_000 }))).toBe(true);
    expect(shouldRetryQuery(0, new ApiError('rate_limited', 'x', { retryAfterMs: 1_800_000 }))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError('rate_limited', 'x'))).toBe(false);
  });

  it.each(['unauthorized', 'bad_request', 'not_configured', 'cancelled'] as const)('does not retry %s', (code) => {
    expect(shouldRetryQuery(0, new ApiError(code, 'x'))).toBe(false);
  });

  it('does not retry non-API errors', () => {
    expect(shouldRetryQuery(0, new Error('boom'))).toBe(false);
  });
});
