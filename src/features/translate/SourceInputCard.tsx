import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, TextInput, View, type TextInputInstance } from 'react-native';

import { Icon, Mic, Sparkles, X } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { languageLabel } from '@/features/languages/catalog';
import type { LanguageCode } from '@/services/api/types';
import { useDraft } from '@/store/draft';
import { useSettings } from '@/store/settings';
import { fontStyle } from '@/theme/fontStyle';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, limits, type as typeScale } from '@/theme/tokens';

const MAX_CHARS = limits.maxInputChars;
const MIN_LINES = 3;

export interface SourceInputCardProps {
  /** Language the last result detected, when the source is "Detect language". */
  detectedSource: LanguageCode | undefined;
}

/** The text to translate: language label, a large Onest input, character counter, voice and clear actions. */
export function SourceInputCard({ detectedSource }: SourceInputCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const inputRef = useRef<TextInputInstance>(null);
  const text = useDraft((state) => state.text);
  const setText = useDraft((state) => state.setText);
  const source = useSettings((state) => state.source);
  const atLimit = text.length >= MAX_CHARS;

  useEffect(() => {
    if (atLimit) AccessibilityInfo.announceForAccessibility(`Limit reached: ${MAX_CHARS.toLocaleString()} characters`);
  }, [atLimit]);

  const code = source === 'auto' ? detectedSource : source;
  const label = code ? languageLabel(code) : 'Detect language';
  const detected = source === 'auto' && detectedSource !== undefined;
  const count = text.length.toLocaleString();
  const max = MAX_CHARS.toLocaleString();

  return (
    <Card>
      <View
        accessible
        accessibilityLabel={detected ? `${label}, detected automatically` : label}
        style={styles.labelRow}>
        <Text variant="section" tone="muted" numberOfLines={1} style={styles.label}>
          {label}
        </Text>
        {detected ? (
          <View style={styles.detected}>
            <Icon icon={Sparkles} size={14} color={colors.textMuted} />
            <Text variant="caption" tone="muted">
              Detected
            </Text>
          </View>
        ) : null}
      </View>
      <TextInput
        ref={inputRef}
        value={text}
        onChangeText={setText}
        placeholder="Type or paste text"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Text to translate"
        multiline
        scrollEnabled={false}
        maxLength={MAX_CHARS}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        maxFontSizeMultiplier={1.35}
        style={styles.input}
      />
      <View style={styles.footer}>
        <Text
          variant="mono"
          tone={atLimit ? 'accent' : 'muted'}
          accessibilityLabel={`${count} of ${max} characters`}
          style={styles.counter}>
          {count} / {max}
        </Text>
        <IconButton
          icon={Mic}
          label="Voice translation"
          variant="ghost"
          onPress={() => router.push({ pathname: '/voice', params: { listen: '1' } })}
        />
        {text ? (
          <IconButton
            icon={X}
            label="Clear text"
            variant="ghost"
            onPress={() => {
              useDraft.getState().clear();
              inputRef.current?.focus();
            }}
          />
        ) : null}
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 20 },
  label: { flex: 1 },
  detected: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  input: {
    ...fontStyle(fonts.ui, '400'),
    fontSize: typeScale.callout.fontSize,
    lineHeight: typeScale.callout.lineHeight,
    color: t.colors.text,
    minHeight: typeScale.callout.lineHeight * MIN_LINES,
    marginTop: 8,
    padding: 0,
    textAlignVertical: 'top',
  },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  counter: { flex: 1 },
}));
