import { useState, type Ref } from 'react';
import {
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { Icon, Search, X } from '@/components/icons';
import { fontStyle } from '@/theme/fontStyle';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radii } from '@/theme/tokens';

import { IconButton } from './Button';
import { Text } from './Text';

export interface SearchFieldProps extends Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<TextInputInstance>;
}

export function SearchField({ value, onChangeText, placeholder, style, ref, ...rest }: SearchFieldProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={[styles.search, style]}>
      <Icon icon={Search} size={18} color={colors.textMuted} />
      <TextInput
        ref={ref}
        {...rest}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={rest.accessibilityLabel ?? placeholder}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        style={styles.searchInput}
        maxFontSizeMultiplier={1.6}
      />
      {value ? (
        <IconButton icon={X} label="Clear search" variant="ghost" size={32} iconSize={16} onPress={() => onChangeText('')} />
      ) : null}
    </View>
  );
}

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<TextInputInstance>;
}

/** Labelled input (Glossa sign-in field): label inside the box, ink outline while focused. */
export function TextField({ label, error, style, onFocus, onBlur, ref, ...rest }: TextFieldProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      <View style={[styles.field, focused && styles.fieldFocused, error ? styles.fieldError : null]}>
        <Text variant="caption" tone="muted">
          {label}
        </Text>
        <TextInput
          ref={ref}
          {...rest}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={styles.fieldInput}
          maxFontSizeMultiplier={1.6}
        />
      </View>
      {error ? (
        <Text variant="caption" tone="danger" accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  search: {
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 6,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    color: t.colors.text,
    fontSize: 16,
    ...fontStyle(fonts.ui, '400'),
  },
  field: {
    minHeight: 60,
    borderRadius: radii.input,
    borderWidth: 1.5,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    paddingHorizontal: 16,
    paddingTop: 9,
    paddingBottom: 6,
  },
  fieldFocused: { borderColor: t.colors.secondary },
  fieldError: { borderColor: t.colors.danger },
  fieldInput: {
    color: t.colors.text,
    fontSize: 17,
    paddingVertical: 4,
    ...fontStyle(fonts.ui, '400'),
  },
  error: { marginTop: 6, marginLeft: 4 },
}));
