/**
 * Test-only module stand-ins for the voice and conversation screen tests. Never import from app code.
 *
 * shortcut: they cover two gaps in the shared Jest setup: lucide-react-native icons resolve to `.mjs` files the
 * jest-expo transform skips, and the official Reanimated 4 mock throws while loading on the native test platform.
 * Delete this file (and the jest.mock lines that use it) once jest.config.js / jest.setup.js handle both.
 */

/** Every icon export (and `Icon`) renders nothing: icons are decorative, labels live on the controls. */
export function iconsStub(): object {
  const Glyph = () => null;
  return new Proxy({}, { get: (_target, key) => (key === '__esModule' ? true : key === 'then' ? undefined : Glyph) });
}

/** The Reanimated APIs these screens and the UI kit touch, without animation. */
export function reanimatedStub(): object {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const same = <T>(value: T): T => value;
  const layoutAnimation = { duration: () => layoutAnimation };
  return {
    __esModule: true,
    default: { View },
    useReducedMotion: () => false,
    useSharedValue: <T>(value: T) => ({ get: () => value, set: () => undefined }),
    useAnimatedStyle: () => ({}),
    withTiming: same,
    withRepeat: same,
    withSequence: same,
    cancelAnimation: () => undefined,
    interpolateColor: () => 'transparent',
    Easing: { inOut: same, quad: same },
    FadeIn: layoutAnimation,
    FadeOut: layoutAnimation,
  };
}
