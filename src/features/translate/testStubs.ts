import { View } from 'react-native';

/**
 * Test-only module stand-ins for the Translate, detail and language-picker screen tests. Never import from app code.
 *
 * shortcut: they cover two gaps in the shared Jest setup: lucide-react-native icons resolve to `.mjs` files the
 * jest-expo transform skips, and the official Reanimated 4 mock throws while loading ("setCSSEventHandler is not
 * available in JSReanimated"). Delete this file and its jest.mock lines once jest.config.js / jest.setup.js cover both.
 */

/** Every icon export (and `Icon`) becomes a component that renders nothing: icons are decorative in these tests. */
export function iconsStub(): object {
  const Glyph = () => null;
  return new Proxy(
    {},
    { get: (_target, key) => (key === '__esModule' ? true : key === 'then' ? undefined : Glyph) },
  );
}

/** The Reanimated APIs the UI kit touches, without animation. */
export function reanimatedStub(): object {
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
    interpolateColor: () => 'transparent',
    FadeIn: layoutAnimation,
    FadeOut: layoutAnimation,
  };
}
