import { QueryClient } from '@tanstack/react-query';

import { isApiError } from '@/services/api/errors';

const MAX_RETRY_DELAY_MS = 8_000;

/**
 * Mirrors the web client (PROJECT_SPEC): one automatic retry for a gateway/provider failure (502/503) or a dropped
 * connection; never after a timeout (the request may still be running upstream); a 429 only when it asks for a short
 * wait: an exhausted hourly budget will not recover by retrying. `failureCount` is 0 on the first failure.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 1 || !isApiError(error)) return false;
  if (error.code === 'server' || error.code === 'network') return true;
  return error.code === 'rate_limited' && error.retryAfterMs !== undefined && error.retryAfterMs <= MAX_RETRY_DELAY_MS;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetryQuery,
        retryDelay: (attempt, error) =>
          isApiError(error) && error.retryAfterMs !== undefined
            ? Math.min(error.retryAfterMs, MAX_RETRY_DELAY_MS)
            : Math.min(500 * 2 ** attempt, MAX_RETRY_DELAY_MS),
        staleTime: 30 * 60_000,
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  });
}

export const queryClient = createQueryClient();
