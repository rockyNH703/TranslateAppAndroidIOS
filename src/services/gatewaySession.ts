import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { z } from 'zod';

import { appConfig } from '@/config/env';
import { kvStorage } from '@/services/storage/kv';
import { logWarn } from '@/utils/log';

import { ApiError } from './api/errors';
import { requestJson } from './api/httpClient';
import { saveSession, useCredentials } from './credentials';
import { deleteSecret } from './secureStore';

/**
 * Gateway session (contract v1, F:\TranslateAppGateway\contract\api.ts):
 *   POST /v1/session { client_id, platform, app_version? } → 201 { token, token_type, expires_in, expires_at }
 * `client_id` is a random install id (not a secret). Tokens last ~15 minutes; refresh with under 60 s left, or once
 * after a 401 `token_expired`.
 */

export const REFRESH_MARGIN_MS = 60_000;
const CLIENT_ID_KEY = 'client-id';

const sessionResponseSchema = z.object({
  token: z.string().min(1),
  token_type: z.literal('Bearer'),
  expires_in: z.number().positive(),
  expires_at: z.string(),
});

/** RFC 4122 v4 layout. Install ids need uniqueness, not secrecy. */
export function randomUuid(random: () => number = Math.random): string {
  const hex = Array.from({ length: 32 }, () => Math.floor(random() * 16).toString(16));
  hex[12] = '4';
  hex[16] = ((parseInt(hex[16] ?? '0', 16) & 0x3) | 0x8).toString(16);
  const s = hex.join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
}

function clientId(): string {
  const existing = kvStorage.getItem(CLIENT_ID_KEY);
  if (typeof existing === 'string' && existing.length > 0) return existing;
  const created = randomUuid();
  void kvStorage.setItem(CLIENT_ID_KEY, created);
  return created;
}

function platform(): 'ios' | 'android' | 'web' {
  if (Platform.OS === 'ios' || Platform.OS === 'android') return Platform.OS;
  return 'web';
}

let inFlight: Promise<string> | null = null;

async function createSession(fetchImpl?: typeof fetch): Promise<string> {
  if (!appConfig.apiBaseUrl) throw new ApiError('not_configured', 'EXPO_PUBLIC_API_BASE_URL (gateway URL) is not set');
  const data = await requestJson({
    baseUrl: appConfig.apiBaseUrl,
    path: '/v1/session',
    method: 'POST',
    body: { client_id: clientId(), platform: platform(), app_version: Constants.expoConfig?.version },
    schema: sessionResponseSchema,
    fetchImpl,
  });
  const parsedExpiry = Date.parse(data.expires_at);
  const expiresAt = Number.isNaN(parsedExpiry) ? Date.now() + data.expires_in * 1000 : parsedExpiry;
  await saveSession(data.token, expiresAt).catch((error: unknown) => {
    // Keychain failure: keep the token in memory for this run rather than failing the request.
    logWarn('Could not store the gateway session', error);
    useCredentials.setState({ token: data.token, expiresAt });
  });
  return data.token;
}

/** A token with more than a minute left, creating or refreshing the session as needed (one request at a time). */
export async function ensureSessionToken(fetchImpl?: typeof fetch, now: number = Date.now()): Promise<string> {
  const { token, expiresAt } = useCredentials.getState();
  if (token && (expiresAt === null || expiresAt - now > REFRESH_MARGIN_MS)) return token;
  inFlight ??= createSession(fetchImpl).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

/**
 * After a 401: forget the token so the next call starts a new session. Given the refused token, it only clears that
 * one: when two requests fail together, the second must not throw away the session the first has just started.
 */
export async function invalidateSession(rejectedToken?: string): Promise<void> {
  if (rejectedToken !== undefined && useCredentials.getState().token !== rejectedToken) return;
  // In memory first and synchronously: an overlapping 401 then sees the token gone, and nothing after the await can
  // wipe a session minted meanwhile. shortcut: that new session may lose its keychain copy (memory keeps it; the
  // next launch starts another), acceptable for a 15-minute anonymous token.
  useCredentials.setState({ token: null, expiresAt: null });
  await deleteSecret('gateway.session').catch((error: unknown) => logWarn('Could not clear the gateway session', error));
}
