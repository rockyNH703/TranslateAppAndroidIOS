import { useQuery } from '@tanstack/react-query';

import { getTranslationService, useServiceMode } from '@/services/api/translationService';
import type { Language } from '@/services/api/types';

import { LANGUAGES } from './catalog';

export interface AvailableLanguages {
  languages: readonly Language[];
  /** True when the list comes from the connected service (only these languages will translate). */
  fromService: boolean;
  isLoading: boolean;
}

/**
 * Languages the live service can translate. The real API publishes its list; the demo adapter has none, so the
 * bundled catalogue is shown.
 */
export function useAvailableLanguages(): AvailableLanguages {
  const mode = useServiceMode();
  const query = useQuery({
    queryKey: ['languages', mode],
    queryFn: ({ signal }) => getTranslationService().listLanguages({ signal }),
    staleTime: 60 * 60_000,
  });
  if (query.data && query.data.length > 0) {
    const sorted = [...query.data].sort((a, b) => a.name.localeCompare(b.name));
    return { languages: sorted, fromService: true, isLoading: false };
  }
  return { languages: LANGUAGES, fromService: false, isLoading: mode === 'http' && query.isLoading };
}
