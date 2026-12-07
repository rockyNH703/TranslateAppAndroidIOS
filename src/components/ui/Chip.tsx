import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type LucideIcon } from '@/components/icons';
import { displayCode, languageLabel } from '@/features/languages/catalog';
import type { LanguageCode } from '@/services/api/types';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { radii, sizes } from '@/theme/tokens';

import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  count?: number;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** 32px pill filter; the active one is ink. */
export function Chip({ label, selected = false, onPress, icon, count, accessibilityLabel, testID, style }: ChipProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const fg = selected ? colors.onSecondary : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (count === undefined ? label : `${label}, ${count}`)}
      accessibilityState={{ selected }}
      onPress={onPress}
      disabled={!onPress}
      hitSlop={6}
      testID={testID}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed, style]}>
      {icon ? <Icon icon={icon} size={sizes.iconSmall} color={fg} /> : null}
      <Text variant="label" style={{ color: fg }} numberOfLines={1}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text variant="caption" style={{ color: selected ? colors.onSecondary : colors.textMuted }}>
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

export type LanguageTagVariant = 'muted' | 'accent' | 'selected' | 'onInk';

export interface LanguageTagProps {
  code: LanguageCode;
  variant?: LanguageTagVariant;
  size?: 'sm' | 'md';
  /** Read the language name to screen readers (tags beside a spelled-out name stay silent). */
  announce?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Language code in Geist Mono on a soft chip: EN, PT, JA. */
export function LanguageTag({ code, variant = 'muted', size = 'sm', announce = false, style }: LanguageTagProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const palette = {
    muted: { bg: colors.surfaceMuted, fg: colors.textMuted },
    accent: { bg: colors.accentSoft, fg: colors.accentText },
    selected: { bg: colors.accentStrong, fg: colors.onAccent },
    onInk: { bg: colors.inkRaised, fg: colors.onInkMuted },
  }[variant];
  return (
    <View
      accessible={announce}
      accessibilityLabel={announce ? languageLabel(code) : undefined}
      importantForAccessibility={announce ? 'yes' : 'no-hide-descendants'}
      accessibilityElementsHidden={!announce}
      style={[styles.tag, size === 'md' && styles.tagMd, { backgroundColor: palette.bg }, style]}>
      <Text variant="mono" style={{ color: palette.fg }} maxFontSizeMultiplier={1.3}>
        {displayCode(code)}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  chip: {
    height: sizes.chip,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selected: { backgroundColor: t.colors.secondary, borderColor: t.colors.secondary },
  pressed: { opacity: 0.8 },
  tag: {
    minWidth: 28,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagMd: { minWidth: 36, height: 28, borderRadius: radii.tag },
}));
