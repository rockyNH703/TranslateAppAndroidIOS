import { useEffect } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { CircleAlert, Icon, RotateCcw, type LucideIcon } from '@/components/icons';
import type { UserFacingError } from '@/services/api/errors';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';

import { Button } from './Button';
import { Text } from './Text';

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** What is missing, why, and the one thing to do about it. */
export function EmptyState({ icon, title, message, action, style, testID }: EmptyStateProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.empty, style]} testID={testID}>
      <View style={styles.emptyIcon}>
        <Icon icon={icon} size={24} color={colors.text} />
      </View>
      <Text variant="heading" align="center" accessibilityRole="header">
        {title}
      </Text>
      <Text variant="body" tone="muted" align="center" style={styles.emptyMessage}>
        {message}
      </Text>
      {action ? <Button label={action.label} onPress={action.onPress} variant="outline" size="md" style={styles.emptyAction} /> : null}
    </View>
  );
}

export interface InlineErrorProps {
  error: UserFacingError;
  onRetry?: () => void;
  tone?: 'surface' | 'ink';
  testID?: string;
}

export function InlineError({ error, onRetry, tone = 'surface', testID }: InlineErrorProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const onInk = tone === 'ink';
  return (
    <View style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite" testID={testID}>
      <View style={styles.errorHead}>
        <Icon icon={CircleAlert} size={18} color={onInk ? colors.accent : colors.accentText} />
        <Text variant="bodyStrong" tone={onInk ? 'onInk' : 'default'} style={styles.errorTitle}>
          {error.title}
        </Text>
      </View>
      <Text variant="caption" tone={onInk ? 'onInkMuted' : 'muted'}>
        {error.message}
      </Text>
      {error.retryable && onRetry ? (
        <Button
          label="Try again"
          icon={RotateCcw}
          onPress={onRetry}
          size="sm"
          variant={onInk ? 'outline' : 'outline'}
          style={styles.retry}
        />
      ) : null}
    </View>
  );
}

export interface SkeletonLinesProps {
  lines?: number;
  tone?: 'ink' | 'surface';
  lineHeight?: number;
}

/** Quiet loading placeholder: a slow opacity pulse, static when Reduce Motion is on. */
export function SkeletonLines({ lines = 2, tone = 'surface', lineHeight = 18 }: SkeletonLinesProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(0.55);

  useEffect(() => {
    if (reduceMotion) return;
    opacity.set(withRepeat(withSequence(withTiming(1, { duration: 650 }), withTiming(0.55, { duration: 650 })), -1));
  }, [reduceMotion, opacity]);

  const pulse = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const color = tone === 'ink' ? colors.inkRaised : colors.surfaceMuted;

  return (
    <Animated.View style={[styles.skeleton, pulse]} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: lines }, (_, index) => (
        <View
          key={index}
          style={[
            styles.skeletonLine,
            { height: lineHeight, backgroundColor: color, width: index === lines - 1 && lines > 1 ? '62%' : '100%' },
          ]}
        />
      ))}
    </Animated.View>
  );
}

const useStyles = makeStyles((t) => ({
  empty: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 8 },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: t.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  emptyMessage: { maxWidth: 320 },
  emptyAction: { marginTop: 12 },
  error: { gap: 6 },
  errorHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorTitle: { flexShrink: 1 },
  retry: { alignSelf: 'flex-start', marginTop: 6 },
  skeleton: { gap: 10, paddingVertical: 4 },
  skeletonLine: { borderRadius: 6 },
}));
