import { View } from 'react-native';

/**
 * Test-only module stand-ins for the History and Saved screen tests. Never import them from app code.
 *
 * shortcut: they cover two gaps in the shared Jest setup. lucide-react-native icons resolve to `.mjs` files that the
 * jest-expo transform skips, and the official Reanimated 4 mock throws while loading on the native test platform.
 * Delete this file (and the jest.mock lines that use it) once jest.config.js / jest.setup.js handle both.
 */

/** Every icon export (and `Icon`) becomes a component that renders nothing: icons are decorative here. */
export function iconsStub(): object {
  const Glyph = () => null;
  return new Proxy(
    {},
    {
      get: (_target, key) => {
        if (key === '__esModule') return true;
        return typeof key === 'string' && key !== 'then' ? Glyph : undefined;
      },
    },
  );
}

/** The few Reanimated APIs the UI kit touches, without animation. */
export function reanimatedStub(): object {
  const passThrough = <T>(value: T) => value;
  const layoutAnimation = { duration: () => layoutAnimation };
  return {
    __esModule: true,
    default: { View },
    useReducedMotion: () => false,
    useSharedValue: <T>(value: T) => ({ get: () => value, set: () => undefined }),
    useAnimatedStyle: () => ({}),
    withTiming: passThrough,
    withRepeat: passThrough,
    withSequence: passThrough,
    interpolateColor: () => 'transparent',
    FadeIn: layoutAnimation,
    FadeOut: layoutAnimation,
  };
}
