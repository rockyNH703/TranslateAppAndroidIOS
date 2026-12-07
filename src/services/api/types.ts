import { z } from 'zod';

/**
 * Domain types for translation. These are the app's own contract: adapters map whatever the backend returns into
 * these shapes, so screens never depend on a wire format. Nothing here describes a backend endpoint.
 */

/** BCP-47 tag as used by the app, e.g. 'en', 'pt-PT', 'zh-Hans'. */
export type LanguageCode = string;
export type SourceLanguage = LanguageCode | 'auto';
export type Formality = 'default' | 'formal' | 'informal';

export interface Language {
  code: LanguageCode;
  /** English name, e.g. 'Portuguese'. */
  name: string;
  /** Endonym, e.g. 'Português'. */
  nativeName: string;
  /** Region or script shown beside the name, e.g. 'Portugal'. */
  variant?: string;
  rtl?: boolean;
  popular?: boolean;
}

export interface TranslateRequest {
  text: string;
  source: SourceLanguage;
  target: LanguageCode;
  formality?: Formality;
}

export const alternativeSchema = z.object({
  text: z.string().min(1),
  note: z.string().optional(),
});

export const translateResultSchema = z.object({
  text: z.string(),
  /** Resolved source language (the detected one when the request said 'auto'). */
  source: z.string().min(2),
  target: z.string().min(2),
  detected: z.boolean(),
  pronunciation: z.string().optional(),
  alternatives: z.array(alternativeSchema).optional(),
  /** True when the result came from the development mock, never from a real engine. */
  isDemo: z.boolean(),
});

export type Alternative = z.infer<typeof alternativeSchema>;
export type TranslateResult = z.infer<typeof translateResultSchema>;

export interface DetectResult {
  language: LanguageCode;
  /** 0–1. */
  confidence: number;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

/** What the connected service can do, so screens show only controls that work. */
export interface ServiceCapabilities {
  /** Honours `formality` in translate requests. */
  formality: boolean;
  /** Returns `pronunciation` (at least sometimes). */
  pronunciation: boolean;
  /** Returns `alternatives` (at least sometimes). */
  alternatives: boolean;
  /** Reports the detected source language when asked to auto-detect. */
  detection: boolean;
}

export interface TranslationService {
  readonly mode: 'mock' | 'http';
  readonly capabilities: ServiceCapabilities;
  translate(request: TranslateRequest, options?: RequestOptions): Promise<TranslateResult>;
  detectLanguage(text: string, options?: RequestOptions): Promise<DetectResult>;
  /** Languages the backend supports; `null` means "use the bundled catalogue". */
  listLanguages(options?: RequestOptions): Promise<Language[] | null>;
}
