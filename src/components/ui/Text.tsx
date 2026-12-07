import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { fontStyle, type FontWeight } from '@/theme/fontStyle';
import { useTheme } from '@/theme/ThemeProvider';
import { type as typeScale, type Palette, type TypeVariant } from '@/theme/tokens';

export type TextTone =
  | 'default'
  | 'muted'
  | 'subtle'
  | 'accent'
  | 'onInk'
  | 'onInkMuted'
  | 'onAccent'
  | 'onSecondary'
  | 'success'
  | 'danger';

function toneColor(tone: TextTone, colors: Palette): string {
  switch (tone) {
    case 'muted':
      return colors.textMuted;
    case 'subtle':
      return colors.textSubtle;
    case 'accent':
      return colors.accentText;
    case 'onInk':
      return colors.onInk;
    case 'onInkMuted':
      return colors.onInkMuted;
    case 'onAccent':
      return colors.onAccent;
    case 'onSecondary':
      return colors.onSecondary;
    case 'success':
      return colors.successText;
    case 'danger':
      return colors.accentText;
    default:
      return colors.text;
  }
}

const VARIANT_STYLES = Object.fromEntries(
  (Object.keys(typeScale) as TypeVariant[]).map((variant) => {
    const spec = typeScale[variant];
    const style: TextStyle = {
      ...fontStyle(spec.fontFamily as Parameters<typeof fontStyle>[0], spec.fontWeight),
      fontSize: spec.fontSize,
      lineHeight: spec.lineHeight,
      letterSpacing: spec.letterSpacing,
      textTransform: spec.textTransform,
    };
    return [variant, style];
  }),
) as Record<TypeVariant, TextStyle>;

/** Display sizes scale with Dynamic Type / font scale too, but are capped so headings never break layouts. */
const DISPLAY: ReadonlySet<TypeVariant> = new Set(['largeTitle', 'title', 'translation', 'translationSmall', 'callout']);

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  tone?: TextTone;
  italic?: boolean;
  weight?: FontWeight;
  align?: TextStyle['textAlign'];
}

export function Text({
  variant = 'body',
  tone = 'default',
  italic,
  weight,
  align,
  style,
  maxFontSizeMultiplier,
  ...rest
}: TextProps) {
  const { colors } = useTheme();
  const spec = typeScale[variant];
  const override =
    italic || weight
      ? fontStyle(spec.fontFamily as Parameters<typeof fontStyle>[0], weight ?? spec.fontWeight, italic)
      : null;
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? (DISPLAY.has(variant) ? 1.35 : 1.8)}
      style={[VARIANT_STYLES[variant], override, { color: toneColor(tone, colors) }, align ? { textAlign: align } : null, style]}
    />
  );
}
