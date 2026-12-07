import { create } from 'zustand';

import { logWarn } from '@/utils/log';

import { deleteSecret, readSecret, writeSecret } from './secureStore';

/**
 * Short-lived session token issued by the TranslateApp gateway (never an AI-provider key: partner credentials stay
 * on the server). Kept in the device keychain and mirrored in memory while the app runs.
 */
interface CredentialsState {
  status: 'loading' | 'ready' | 'unavailable';
  token: string | null;
  /** Epoch ms; null when unknown. */
  expiresAt: number | null;
}

export const useCredentials = create<CredentialsState>()(() => ({ status: 'loading', token: null, expiresAt: null }));

interface StoredSession {
  token: string;
  expiresAt: number | null;
}

function parseStored(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === 'object' && typeof (value as StoredSession).token === 'string') {
      const { token, expiresAt } = value as StoredSession;
      return { token, expiresAt: typeof expiresAt === 'number' ? expiresAt : null };
    }
  } catch {
    // Corrupt entry: treated as no session.
  }
  return null;
}

export function isSessionValid(state: Pick<CredentialsState, 'token' | 'expiresAt'>, now: number = Date.now()): boolean {
  return state.token !== null && (state.expiresAt === null || state.expiresAt > now);
}

export async function loadCredentials(): Promise<void> {
  try {
    const session = parseStored(await readSecret('gateway.session'));
    useCredentials.setState({ status: 'ready', token: session?.token ?? null, expiresAt: session?.expiresAt ?? null });
  } catch (error) {
    // Web builds and some emulators have no secure storage: the app stays in demo mode.
    logWarn('Secure storage unavailable; gateway session cannot be loaded', error);
    useCredentials.setState({ status: 'unavailable', token: null, expiresAt: null });
  }
}

export async function saveSession(token: string, expiresAt: number | null): Promise<void> {
  await writeSecret('gateway.session', JSON.stringify({ token, expiresAt }));
  useCredentials.setState({ status: 'ready', token, expiresAt });
}

export async function clearSession(): Promise<void> {
  await deleteSecret('gateway.session');
  useCredentials.setState({ token: null, expiresAt: null });
}
