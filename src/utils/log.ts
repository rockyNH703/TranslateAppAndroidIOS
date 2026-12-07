/**
 * Non-fatal problems (a voice that failed to play, a cosmetic native call) are reported here instead of being
 * swallowed. Development builds print them; production builds stay quiet until a crash/analytics reporter is chosen.
 */
export function logWarn(message: string, error?: unknown): void {
  if (__DEV__) {
    console.warn(`[translate] ${message}`, error ?? '');
  }
}
