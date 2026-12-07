import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation, layout, radii } from '@/theme/tokens';

import { Text } from './Text';

export interface CardProps {
  children: ReactNode;
  padded?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** White card, hairline border, very soft offset shadow (Glossa's base surface). */
export function Card({ children, padded = true, onPress, accessibilityLabel, accessibilityHint, testID, style }: CardProps) {
  const styles = useStyles();
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [styles.card, padded && styles.padded, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return (
    <View testID={testID} style={[styles.card, padded && styles.padded, style]}>
      {children}
    </View>
  );
}

/** Glossa's vermilion corner bracket that introduces a translation. Decorative. */
export function CornerBracket({ size = 12, color }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 12 12" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="M1.25 11V1.25H11" stroke={color ?? colors.accent} strokeWidth={2.2} fill="none" strokeLinecap="square" />
    </Svg>
  );
}

export interface InkCardProps {
  /** Short line after the bracket, e.g. "Portuguese, Portugal". */
  label?: string;
  /** Element at the right of the label row (formality chip, demo badge). */
  headerRight?: ReactNode;
  children: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** The one deep card per screen that carries the translation. */
export function InkCard({ label, headerRight, children, testID, style }: InkCardProps) {
  const styles = useStyles();
  return (
    <View testID={testID} style={[styles.ink, style]}>
      {label || headerRight ? (
        <View style={styles.inkHeader}>
          <CornerBracket />
          {label ? (
            <Text variant="caption" tone="onInkMuted" style={styles.inkLabel} numberOfLines={1}>
              {label}
            </Text>
          ) : (
            <View style={styles.inkLabel} />
          )}
          {headerRight}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: {
    backgroundColor: t.colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: t.colors.border,
    shadowColor: t.colors.shadow,
    ...elevation.card,
  },
  padded: { padding: layout.cardPadding },
  pressed: { backgroundColor: t.colors.surfaceMuted },
  ink: {
    backgroundColor: t.colors.ink,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: t.colors.inkBorder,
    padding: 20,
    shadowColor: t.colors.shadow,
    ...(t.scheme === 'light' ? elevation.raised : {}),
  },
  inkHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12, minHeight: 24 },
  inkLabel: { flex: 1 },
}));
