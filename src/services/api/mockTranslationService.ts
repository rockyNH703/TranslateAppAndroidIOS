import { displayCode } from '@/features/languages/catalog';
import { normalizeForMatch } from '@/utils/text';

import { ApiError } from './errors';
import { SAMPLE_PHRASES, type SamplePhrase } from './samplePhrases';
import type {
  DetectResult,
  LanguageCode,
  RequestOptions,
  TranslateRequest,
  TranslateResult,
  TranslationService,
} from './types';

/**
 * Development adapter. Translates the sample phrases for real (hand-checked), and returns an obviously fake
 * "[PT] your text" result for everything else, always flagged `isDemo` so the UI can label it. It never pretends to
 * be a translation engine.
 */

export const MOCK_LATENCY_MS = 320;

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiError('cancelled', 'Request cancelled'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(new ApiError('cancelled', 'Request cancelled'));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

const SCRIPT_RULES: readonly [RegExp, LanguageCode][] = [
  [/[぀-ヿ]/, 'ja'],
  [/[가-힯]/, 'ko'],
  [/[一-鿿]/, 'zh-Hans'],
  [/[Ѐ-ӿ]/, 'ru'],
  [/[֐-׿]/, 'he'],
  [/[؀-ۿ]/, 'ar'],
  [/[Ͱ-Ͽ]/, 'el'],
  [/[ऀ-ॿ]/, 'hi'],
  [/[฀-๿]/, 'th'],
];

const STOPWORDS: Record<LanguageCode, readonly string[]> = {
  en: ['the', 'is', 'are', 'where', 'what', 'you', 'and', 'to', 'of', 'a', 'i', 'it', 'please', 'thank', 'for', 'my'],
  'pt-PT': ['o', 'os', 'as', 'é', 'onde', 'não', 'obrigado', 'obrigada', 'por', 'favor', 'uma', 'um', 'fica', 'pela', 'você'],
  es: ['el', 'los', 'las', 'es', 'dónde', 'donde', 'gracias', 'por', 'favor', 'una', 'está', 'qué', 'usted', 'hay'],
  fr: ['le', 'les', 'est', 'où', 'merci', 'pour', 'une', 'je', 'vous', 'plaît', 'avez', 'pas', 'du'],
  de: ['der', 'die', 'das', 'ist', 'wo', 'danke', 'bitte', 'ein', 'eine', 'und', 'ich', 'sie', 'nicht', 'mit'],
  it: ['il', 'lo', 'è', 'dove', 'grazie', 'per', 'favore', 'una', 'che', 'di', 'sono', 'posso', 'non'],
  sv: ['och', 'är', 'var', 'tack', 'ett', 'jag', 'du', 'det', 'att', 'för', 'inte', 'med', 'kan'],
  nl: ['het', 'waar', 'dank', 'een', 'ik', 'je', 'niet', 'alstublieft', 'bedankt', 'zijn'],
};

const DIACRITIC_HINTS: readonly [RegExp, LanguageCode][] = [
  [/[ãõç]/, 'pt-PT'],
  [/[ñ¿¡]/, 'es'],
  [/ß/, 'de'],
  [/å/, 'sv'],
];

/** Heuristic detector used only by the mock adapter (script ranges, then stop-word counts). */
export function detectLanguageHeuristic(text: string): DetectResult {
  for (const [pattern, language] of SCRIPT_RULES) {
    if (pattern.test(text)) return { language, confidence: 0.9 };
  }
  const lower = text.toLowerCase();
  const words = lower.split(/[\s.,!?¿¡;:"()«»„“”…/-]+/).filter(Boolean);
  const scores = new Map<LanguageCode, number>();
  for (const [language, list] of Object.entries(STOPWORDS)) {
    const set = new Set(list);
    scores.set(language, words.filter((word) => set.has(word)).length);
  }
  for (const [pattern, language] of DIACRITIC_HINTS) {
    if (pattern.test(lower)) scores.set(language, (scores.get(language) ?? 0) + 2);
  }
  let best: LanguageCode = 'en';
  let bestScore = 0;
  for (const [language, score] of scores) {
    if (score > bestScore) {
      best = language;
      bestScore = score;
    }
  }
  if (bestScore === 0) return { language: 'en', confidence: 0.3 };
  return { language: best, confidence: Math.min(0.95, 0.45 + bestScore * 0.15) };
}

function findSample(text: string, source: LanguageCode): SamplePhrase | undefined {
  const needle = normalizeForMatch(text);
  if (!needle) return undefined;
  return SAMPLE_PHRASES.find((phrase) => {
    const own = phrase[source];
    return own !== undefined && normalizeForMatch(own.text) === needle;
  });
}

export function createMockTranslationService(latencyMs: number = MOCK_LATENCY_MS): TranslationService {
  return {
    mode: 'mock',
    // The mock ignores formality; samples carry pronunciation/alternatives; detection is a local heuristic.
    capabilities: { formality: false, pronunciation: true, alternatives: true, detection: true },

    async translate(request: TranslateRequest, options?: RequestOptions): Promise<TranslateResult> {
      await wait(latencyMs, options?.signal);
      const text = request.text.trim();
      if (!text) throw new ApiError('bad_request', 'Nothing to translate');

      const detected = request.source === 'auto';
      const source = detected ? detectLanguageHeuristic(text).language : request.source;

      if (source === request.target) {
        return { text, source, target: request.target, detected, isDemo: true };
      }

      const sample = findSample(text, source)?.[request.target];
      if (sample) {
        return {
          text: sample.text,
          source,
          target: request.target,
          detected,
          pronunciation: sample.pronunciation,
          alternatives: sample.alternatives,
          isDemo: true,
        };
      }

      return { text: `[${displayCode(request.target)}] ${text}`, source, target: request.target, detected, isDemo: true };
    },

    async detectLanguage(text: string, options?: RequestOptions): Promise<DetectResult> {
      await wait(Math.round(latencyMs / 2), options?.signal);
      return detectLanguageHeuristic(text);
    },

    async listLanguages(): Promise<null> {
      return null;
    },
  };
}
