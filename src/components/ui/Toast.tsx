import { useEffect } from 'react';
import { AccessibilityInfo } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { makeStyles } from '@/theme/makeStyles';
import { radii } from '@/theme/tokens';

import { Text } from './Text';

const TOAST_MS = 1800;

const useToastStore = create<{ message: string | null; key: number }>()(() => ({ message: null, key: 0 }));

/** Brief confirmation ("Copied", "Saved"), also announced to screen readers. */
export function showToast(message: string): void {
  useToastStore.setState((state) => ({ message, key: state.key + 1 }));
  AccessibilityInfo.announceForAccessibility(message);
}

export function ToastHost({ bottomOffset = 96 }: { bottomOffset?: number }) {
  const { message, key } = useToastStore();
  const insets = useSafeAreaInsets();
  const styles = useStyles();

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => useToastStore.setState({ message: null }), TOAST_MS);
    return () => clearTimeout(timer);
  }, [message, key]);

  if (!message) return null;
  return (
    <Animated.View
      key={key}
      entering={FadeIn.duration(140)}
      exiting={FadeOut.duration(160)}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[styles.toast, { bottom: insets.bottom + bottomOffset }]}>
      <Text variant="label" style={styles.text}>
        {message}
      </Text>
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: t.scheme === 'light' ? t.colors.ink : t.colors.text,
    borderRadius: radii.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
    shadowColor: t.colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  text: { color: t.scheme === 'light' ? t.colors.onInk : t.colors.background },
}));
