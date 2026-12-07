import { useEffect, useMemo, useState } from 'react';

import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { getTranslationService, useServiceMode, type ServiceMode } from '@/services/api/translationService';
import type {
  Formality,
  LanguageCode,
  ServiceCapabilities,
  SourceLanguage,
  TranslateRequest,
  TranslateResult,
} from '@/services/api/types';
import { useDraft } from '@/store/draft';
import { useHistory, type RecordInput } from '@/store/history';
import { useSettings } from '@/store/settings';
import { limits } from '@/theme/tokens';

import { useTranslationQuery } from './useTranslationQuery';

/** Route id (/translation/current) and playback id of the translation on the Translate tab. */
export const CURRENT_TRANSLATION_ID = 'current';

/** What the live adapter supports, re-read when the adapter switches (an API key is saved or removed). */
export function useServiceCapabilities(): ServiceCapabilities {
  return capabilitiesFor(useServiceMode());
}

// Takes the mode so the React Compiler treats the read as reactive instead of caching it for good.
function capabilitiesFor(_mode: ServiceMode): ServiceCapabilities {
  return getTranslationService().capabilities;
}

/** The request for this text and pair, or null when there is nothing to translate. */
export function buildTranslateRequest(
  text: string,
  source: SourceLanguage,
  target: LanguageCode,
  formality?: Formality,
): TranslateRequest | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  return formality ? { text: trimmed, source, target, formality } : { text: trimmed, source, target };
}

/** Same request (and so the same cache entry) wherever the current pair is needed. */
export function useTranslateRequest(text: string): TranslateRequest | null {
  const source = useSettings((state) => state.source);
  const target = useSettings((state) => state.target);
  const formal = useSettings((state) => state.formal);
  // Formality is only sent to a service that honours it.
  const formality: Formality | undefined = useServiceCapabilities().formality ? (formal ? 'formal' : 'default') : undefined;
  return useMemo(() => buildTranslateRequest(text, source, target, formality), [text, source, target, formality]);
}

export interface LiveTranslation {
  /** Text in the input, as typed. */
  text: string;
  hasText: boolean;
  /** Debounced request; `result` answers it unless `isUpdating`. */
  request: TranslateRequest | null;
  result: TranslateResult | undefined;
  /** `result` belongs to the previous request and the next one is loading (shown dimmed). */
  isUpdating: boolean;
  error: Error | null;
  retry: () => void;
  /** The language the service detected; undefined when not auto-detecting or when it did not say. */
  detectedSource: LanguageCode | undefined;
  /** The settled pair on screen, in the shape history stores; null while loading or updating. */
  entry: RecordInput | null;
}

/**
 * The Translate tab's live translation: debounced, cached and cancellable (useTranslationQuery). A settled result is
 * kept in history once the text has stayed unchanged for `limits.historyCommitIdleMs`.
 */
export function useLiveTranslation(): LiveTranslation {
  const text = useDraft((state) => state.text);
  const hasText = text.trim().length > 0;
  const debouncedText = useDebouncedValue(text, limits.translateDebounceMs);
  const request = useTranslateRequest(debouncedText);
  const query = useTranslationQuery(request);

  // keepPreviousData keeps the last result as placeholder even after the input was emptied. That text is gone, so a
  // placeholder is only shown once the current editing session has produced a result of its own.
  const settledNow = hasText && query.data !== undefined && !query.isPlaceholderData;
  const [session, setSession] = useState({ hasText, settled: settledNow });
  if (session.hasText !== hasText || (settledNow && !session.settled)) {
    setSession({ hasText, settled: settledNow });
  }

  const visible = hasText && request !== null && (!query.isPlaceholderData || session.settled);
  const result = visible ? query.data : undefined;
  const isUpdating = result !== undefined && query.isPlaceholderData;

  const entry = useMemo<RecordInput | null>(() => {
    if (!request || !result || isUpdating) return null;
    return {
      kind: 'text',
      source: result.source,
      target: result.target,
      sourceText: request.text,
      translatedText: result.text,
      pronunciation: result.pronunciation,
      detected: result.detected,
      isDemo: result.isDemo,
    };
  }, [request, result, isUpdating]);

  useEffect(() => {
    if (!entry || text.trim() !== entry.sourceText) return undefined;
    const timer = setTimeout(() => useHistory.getState().record(entry), limits.historyCommitIdleMs);
    return () => clearTimeout(timer);
  }, [entry, text]);

  return {
    text,
    hasText,
    request,
    result,
    isUpdating,
    error: hasText && request !== null ? query.error : null,
    retry: () => {
      void query.refetch();
    },
    // The real API may answer 'auto' without naming the language: that is not a detection.
    detectedSource: result?.detected && result.source !== 'auto' ? result.source : undefined,
    entry,
  };
}
