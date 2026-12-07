import { z } from 'zod';

/**
 * Public build-time configuration. Only EXPO_PUBLIC_* values reach the app, and they are visible to anyone who
 * unpacks the binary: never put secrets here (see .env.example). Each variable is read with a static
 * `process.env.EXPO_PUBLIC_…` expression because Expo inlines them at build time.
 *
 * The app talks only to the TranslateApp gateway (the shared backend that holds AI-provider credentials).
 */

export type ApiMode = 'auto' | 'mock' | 'http';

const envSchema = z.object({
  /** auto: the gateway once a session exists, the labelled demo adapter until then. */
  EXPO_PUBLIC_API_MODE: z.enum(['auto', 'mock', 'http']).default('auto'),
  /** Base URL of the TranslateApp gateway. */
  EXPO_PUBLIC_API_BASE_URL: z
    .url()
    .refine((url) => url.startsWith('https://') || (__DEV__ && url.startsWith('http://')), {
      message: 'must use https (http is allowed in development builds only)',
    })
    .optional(),
});

export interface AppConfig {
  apiMode: ApiMode;
  apiBaseUrl: string | null;
  /** Set when the environment was invalid and the app fell back to demo mode. */
  configError: string | null;
}

export function parseAppConfig(env: Record<string, string | undefined>): AppConfig {
  const parsed = envSchema.safeParse({
    EXPO_PUBLIC_API_MODE: env.EXPO_PUBLIC_API_MODE || undefined,
    EXPO_PUBLIC_API_BASE_URL: env.EXPO_PUBLIC_API_BASE_URL || undefined,
  });
  if (!parsed.success) {
    return {
      apiMode: 'mock',
      apiBaseUrl: null,
      configError: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
    };
  }
  return {
    apiMode: parsed.data.EXPO_PUBLIC_API_MODE,
    apiBaseUrl: parsed.data.EXPO_PUBLIC_API_BASE_URL ?? null,
    configError: null,
  };
}

export const appConfig: AppConfig = parseAppConfig({
  EXPO_PUBLIC_API_MODE: process.env.EXPO_PUBLIC_API_MODE,
  EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
});
