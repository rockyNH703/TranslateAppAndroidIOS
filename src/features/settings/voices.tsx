import type { Voice } from 'expo-speech';
import { useEffect, useState, type ReactElement } from 'react';
import { Pressable, View } from 'react-native';

import { Check, Icon } from '@/components/icons';
import { Text } from '@/components/ui/Text';
import type { LanguageCode } from '@/services/api/types';
import { voicesFor } from '@/services/speech/tts';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { logWarn } from '@/utils/log';

/** Best regional matches come first; six are enough to choose from. */
const MAX_VOICES = 6;

export type VoiceList = { status: 'loading' } | { status: 'ready'; voices: Voice[] } | { status: 'error' };

/** Installed OS voices for a language, loaded up front so the chosen voice can be named. */
export function useVoices(language: LanguageCode): VoiceList {
  const [result, setResult] = useState<{ language: LanguageCode; voices: Voice[] | null } | null>(null);

  useEffect(() => {
    let active = true;
    voicesFor(language)
      .then((voices) => {
        if (active) setResult({ language, voices });
      })
      .catch((error: unknown) => {
        logWarn('Could not list the voices on this phone', error);
        if (active) setResult({ language, voices: null });
      });
    return () => {
      active = false;
    };
  }, [language]);

  if (!result || result.language !== language) return { status: 'loading' };
  return result.voices ? { status: 'ready', voices: result.voices } : { status: 'error' };
}

/** The chosen voice; null means the system default (also when the chosen voice is no longer installed). */
export function chosenVoice(list: VoiceList, identifier: string | undefined): Voice | null | undefined {
  if (!identifier) return null;
  if (list.status === 'loading') return undefined;
  return (list.status === 'ready' ? list.voices.find((voice) => voice.identifier === identifier) : undefined) ?? null;
}

interface VoiceOptionProps {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
}

function VoiceOption({ title, subtitle, selected, onPress }: VoiceOptionProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <View style={styles.body}>
        <Text variant="body">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon icon={Check} size={18} color={colors.accentText} /> : null}
    </Pressable>
  );
}

function VoiceNote({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.option}>
      <Text variant="caption" tone="muted" style={styles.body}>
        {text}
      </Text>
    </View>
  );
}

/**
 * Rows of the inline voice list, returned as an array so ListGroup draws its hairlines between them. Inline rather
 * than an Alert because Android alerts show at most three buttons.
 */
export function voiceOptionRows(
  list: VoiceList,
  current: Voice | null | undefined,
  languageName: string,
  onPick: (identifier: string | null) => void,
): ReactElement[] {
  const voices =
    list.status === 'ready'
      ? list.voices.filter((voice, index) => index < MAX_VOICES || voice.identifier === current?.identifier)
      : [];
  const note =
    list.status === 'loading'
      ? 'Looking for voices…'
      : list.status === 'error'
        ? 'The voices on this phone could not be listed.'
        : voices.length === 0
          ? `This phone has no ${languageName} voice yet. You can add one in the system settings.`
          : null;
  return [
    <VoiceOption key="system" title="System default" selected={current === null} onPress={() => onPick(null)} />,
    ...voices.map((voice) => (
      <VoiceOption
        key={voice.identifier}
        title={voice.name}
        subtitle={voice.language}
        selected={voice.identifier === current?.identifier}
        onPress={() => onPick(voice.identifier)}
      />
    )),
    ...(note ? [<VoiceNote key="note" text={note} />] : []),
  ];
}

const useStyles = makeStyles((t) => ({
  option: {
    minHeight: 48,
    paddingLeft: 32,
    paddingRight: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  body: { flex: 1, gap: 2 },
  pressed: { backgroundColor: t.colors.surfaceMuted },
}));
