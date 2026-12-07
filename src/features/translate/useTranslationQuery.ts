import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { getTranslationService, useServiceMode, type ServiceMode } from '@/services/api/translationService';
import type { TranslateRequest, TranslateResult } from '@/services/api/types';

/** The adapter is part of the key so demo results never answer for the real API (or the reverse). */
export function translationQueryKey(request: TranslateRequest, mode: ServiceMode = 'mock') {
  return ['translate', mode, request.source, request.target, request.formality ?? 'default', request.text] as const;
}

/**
 * Cached, cancellable translation. A newer request cancels the stale one (the adapter receives the AbortSignal),
 * and the previous result stays on screen, dimmed, while the next one loads.
 */
export function useTranslationQuery(request: TranslateRequest | null) {
  const mode = useServiceMode();
  return useQuery<TranslateResult>({
    queryKey: request ? translationQueryKey(request, mode) : ['translate', 'idle'],
    queryFn: ({ signal }) => {
      if (!request) throw new Error('useTranslationQuery ran without a request');
      return getTranslationService().translate(request, { signal });
    },
    enabled: request !== null,
    placeholderData: keepPreviousData,
  });
}
