/**
 * Every link from outside the app (a web page, another app, a notification) passes through here before routing.
 * A link keeps its path but loses its query and fragment. In particular it cannot carry `listen=1`, which only an
 * in-app tap on a microphone sets, so no link can turn the microphone on (SEC-CB2-003). In-app navigation does not
 * pass through here.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return (typeof path === 'string' && path.split(/[?#]/, 1)[0]) || '/';
}
