import { appConfig, type AppConfig } from '@/config/env';

import { createHttpTranslationService } from './httpTranslationService';
import { createMockTranslationService } from './mockTranslationService';
import type { TranslationService } from './types';

let override: TranslationService | null = null;
let mock: TranslationService | null = null;
let http: TranslationService | null = null;

export type ServiceMode = TranslationService['mode'];

/**
 * Which adapter is live. EXPO_PUBLIC_API_MODE=auto (default): the TranslateApp gateway whenever its URL is configured
 * (sessions are created on demand), the labelled demo adapter otherwise. 'mock' forces the demo adapter.
 */
export function resolveServiceMode(config: AppConfig): ServiceMode {
  if (config.apiMode === 'mock' || !config.apiBaseUrl) return 'mock';
  return 'http';
}

export function getTranslationService(): TranslationService {
  if (override) return override;
  if (resolveServiceMode(appConfig) === 'http') {
    http ??= createHttpTranslationService(appConfig);
    return http;
  }
  mock ??= createMockTranslationService();
  return mock;
}

/** The live adapter's mode (fixed per build; a hook so screens can depend on it like any other value). */
export function useServiceMode(): ServiceMode {
  return override ? override.mode : resolveServiceMode(appConfig);
}

/** Tests swap the adapter here instead of mocking modules. */
export function setTranslationService(service: TranslationService | null): void {
  override = service;
}
