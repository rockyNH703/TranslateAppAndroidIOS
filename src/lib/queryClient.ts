import { QueryClient } from '@tanstack/react-query';

import { isApiError, isRetryable } from '@/services/api/errors';

const MAX_RETRIES = 2;
const MAX_RETRY_DELAY_MS = 8_000;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Only transient failures are retried; "not configured" or a 4xx answer will not change by retrying.
        retry: (failureCount, error) => isRetryable(error) && failureCount < MAX_RETRIES,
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
