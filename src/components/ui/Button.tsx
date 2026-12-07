import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type LucideIcon } from '@/components/icons';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { layout, radii, sizes, type Palette } from '@/theme/tokens';

import { Text } from './Text';

export type ButtonVariant = 'primary' | 'accent' | 'outline' | 'ghost' | 'soft';
export type ButtonSize = 'lg' | 'md' | 'sm';

const HEIGHT: Record<ButtonSize, number> = { lg: sizes.button, md: 44, sm: 36 };
const PADDING: Record<ButtonSize, number> = { lg: 24, md: 18, sm: 14 };

function buttonColors(variant: ButtonVariant, colors: Palette): { bg: string; fg: string; border: string } {
  switch (variant) {
    case 'accent':
      return { bg: colors.accentStrong, fg: colors.onAccent, border: colors.accentStrong };
    case 'outline':
      return { bg: colors.surface, fg: colors.text, border: colors.border };
    case 'ghost':
      return { bg: 'transparent', fg: colors.text, border: 'transparent' };
    case 'soft':
      return { bg: colors.accentSoft, fg: colors.accentText, border: colors.accentSoft };
    default:
      return { bg: colors.secondary, fg: colors.onSecondary, border: colors.secondary };
  }
}

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconPosition?: 'start' | 'end';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  iconPosition = 'start',
  loading = false,
  disabled = false,
  fullWidth = false,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { bg, fg, border } = buttonColors(variant, colors);
  const isDisabled = disabled || loading;
  const slop = Math.max(0, (layout.minTarget - HEIGHT[size]) / 2);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      hitSlop={slop}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        { height: HEIGHT[size], paddingHorizontal: PADDING[size], backgroundColor: bg, borderColor: border },
        fullWidth && styles.fullWidth,
        pressed && !isDisabled && styles.pressed,
        isDisabled && !loading && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} accessibilityLabel="Loading" />
      ) : (
        <>
          {icon && iconPosition === 'start' ? <Icon icon={icon} size={18} color={fg} /> : null}
          <Text variant="button" style={{ color: fg }} numberOfLines={1}>
            {label}
          </Text>
          {icon && iconPosition === 'end' ? <Icon icon={icon} size={18} color={fg} /> : null}
        </>
      )}
    </Pressable>
  );
}

export type IconButtonVariant = 'surface' | 'ink' | 'ghost' | 'accent' | 'muted' | 'onInk' | 'translucent';

function iconButtonColors(variant: IconButtonVariant, colors: Palette): { bg: string; fg: string; border: string } {
  switch (variant) {
    case 'ink':
      return { bg: colors.secondary, fg: colors.onSecondary, border: colors.secondary };
    case 'ghost':
      return { bg: 'transparent', fg: colors.text, border: 'transparent' };
    case 'accent':
      return { bg: colors.accent, fg: colors.onAccent, border: colors.accent };
    case 'muted':
      return { bg: colors.surfaceMuted, fg: colors.text, border: colors.surfaceMuted };
    case 'onInk':
      return { bg: 'transparent', fg: colors.onInk, border: 'transparent' };
    case 'translucent':
      return { bg: 'rgba(255,255,255,0.16)', fg: '#ffffff', border: 'rgba(255,255,255,0.24)' };
    default:
      return { bg: colors.surface, fg: colors.text, border: colors.border };
  }
}

export interface IconButtonProps {
  icon: LucideIcon;
  /** Spoken name of the action, e.g. "Copy translation". Required: icon-only controls need one. */
  label: string;
  onPress?: () => void;
  onLongPress?: () => void;
  variant?: IconButtonVariant;
  size?: number;
  iconSize?: number;
  iconColor?: string;
  iconFill?: string;
  disabled?: boolean;
  selected?: boolean;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  label,
  onPress,
  onLongPress,
  variant = 'surface',
  size = sizes.iconButton,
  iconSize = sizes.icon,
  iconColor,
  iconFill,
  disabled = false,
  selected,
  accessibilityHint,
  testID,
  style,
}: IconButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { bg, fg, border } = iconButtonColors(variant, colors);
  const slop = Math.max(0, (layout.minTarget - size) / 2);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={slop}
      testID={testID}
      style={({ pressed }) => [
        styles.iconBase,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, borderColor: border },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      <Icon icon={icon} size={iconSize} color={iconColor ?? fg} fill={iconFill} />
    </Pressable>
  );
}

const useStyles = makeStyles(() => ({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  fullWidth: { alignSelf: 'stretch' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.4 },
  iconBase: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
}));
