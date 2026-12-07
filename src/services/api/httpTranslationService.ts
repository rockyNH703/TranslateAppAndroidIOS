import { z } from 'zod';

import type { AppConfig } from '@/config/env';
import { getLanguage } from '@/features/languages/catalog';
import { ensureSessionToken, invalidateSession } from '@/services/gatewaySession';
import { ownValue } from '@/utils/ownValue';

import { ApiError, isApiError } from './errors';
import { requestJson, type JsonRequest } from './httpClient';
import type {
  DetectResult,
  Language,
  LanguageCode,
  RequestOptions,
  TranslateRequest,
  TranslateResult,
  TranslationService,
} from './types';

/**
 * Adapter for the TranslateApp gateway, contract v1 (F:\TranslateAppGateway\contract\api.ts). The gateway holds the
 * AI-provider credentials; the app only carries a short-lived session token.
 *   POST /v1/translate { text, target, source? } → { translation, source|null, target, numbers_verified, characters }
 *   GET  /v1/languages → { data: [{ code, name, translate, asr, tts }] }
 *   errors: { error: { code, message, retry_after? } }
 * App codes (pt-BR, zh-Hans) are accepted by the gateway; responses carry provider codes (pt, zh), mapped back here.
 */

const translateResponseSchema = z.object({
  translation: z.string(),
  source: z.string().nullable(),
  target: z.string(),
  numbers_verified: z.boolean().optional(),
  characters: z.number().optional(),
});

const languagesResponseSchema = z.object({
  data: z.array(
    z.object({
      code: z.string().min(2),
      name: z.string(),
      translate: z.boolean(),
    }),
  ),
});

/** Provider codes are base languages: its Portuguese is Brazilian and its Chinese is Mandarin (simplified). */
const FROM_PROVIDER: Readonly<Record<string, LanguageCode>> = { pt: 'pt-BR', zh: 'zh-Hans' };

export function fromProviderLanguage(code: string): LanguageCode {
  return ownValue(FROM_PROVIDER, code) ?? code;
}

export interface HttpServiceOptions {
  /** Session token provider; defaults to the gateway session (created/refreshed on demand). */
  getToken?: () => Promise<string>;
  /**
   * Called with the refused token after a 401 (token_expired or a token the gateway rejects) so the next getToken()
   * starts a new session; a newer session started meanwhile by another request is kept.
   */
  onTokenExpired?: (rejectedToken: string) => Promise<void>;
  fetchImpl?: typeof fetch;
}

export function createHttpTranslationService(config: AppConfig, options: HttpServiceOptions = {}): TranslationService {
  const getToken = options.getToken ?? (() => ensureSessionToken(options.fetchImpl));
  const onTokenExpired = options.onTokenExpired ?? invalidateSession;

  /**
   * One authenticated call. On any 401, start a new session once and retry: besides token_expired, the gateway answers
   * `unauthorized` to a token it can no longer verify, e.g. after its signing secret is rotated (SEC-CB2-010).
   */
  async function call<T>(request: Omit<JsonRequest<T>, 'baseUrl' | 'headers' | 'fetchImpl'>): Promise<T> {
    const baseUrl = config.apiBaseUrl;
    if (!baseUrl) throw new ApiError('not_configured', 'EXPO_PUBLIC_API_BASE_URL (gateway URL) is not set');
    const send = (token: string) =>
      requestJson({ ...request, baseUrl, headers: { Authorization: `Bearer ${token}` }, fetchImpl: options.fetchImpl });
    const token = await getToken();
    try {
      return await send(token);
    } catch (error) {
      if (isApiError(error) && (error.status === 401 || error.serverCode === 'token_expired')) {
        await onTokenExpired(token);
        return send(await getToken());
      }
      throw error;
    }
  }

  return {
    mode: 'http',
    capabilities: { formality: false, pronunciation: false, alternatives: false, detection: false },

    async translate(request: TranslateRequest, requestOptions?: RequestOptions): Promise<TranslateResult> {
      const text = request.text.trim();
      if (!text) throw new ApiError('bad_request', 'Nothing to translate');
      const body: Record<string, string> = { text, target: request.target };
      if (request.source !== 'auto') body.source = request.source;

      const data = await call({
        path: '/v1/translate',
        method: 'POST',
        body,
        signal: requestOptions?.signal,
        schema: translateResponseSchema,
      });

      const detectedSource = data.source ? fromProviderLanguage(data.source) : null;
      return {
        text: data.translation,
        // The provider does not report the detected language; keep 'auto' rather than guess.
        source: request.source === 'auto' ? (detectedSource ?? 'auto') : request.source,
        target: request.target,
        detected: request.source === 'auto' && detectedSource !== null,
        isDemo: false,
      };
    },

    async detectLanguage(): Promise<DetectResult> {
      throw new ApiError('not_configured', 'The translation service does not offer language detection');
    },

    async listLanguages(requestOptions?: RequestOptions): Promise<Language[]> {
      const data = await call({ path: '/v1/languages', signal: requestOptions?.signal, schema: languagesResponseSchema });
      return data.data
        .filter((item) => item.translate)
        .map((item) => {
          const code = fromProviderLanguage(item.code);
          return getLanguage(code) ?? { code, name: item.name, nativeName: item.name };
        });
    },
  };
}
