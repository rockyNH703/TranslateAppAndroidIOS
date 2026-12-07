import * as Clipboard from 'expo-clipboard';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Copy, Square, Volume2 } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { InkCard } from '@/components/ui/Card';
import { InlineError, SkeletonLines } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { showToast } from '@/components/ui/Toast';
import { languageLabel } from '@/features/languages/catalog';
import { toUserFacingError } from '@/services/api/errors';
import type { LanguageCode, TranslateResult } from '@/services/api/types';
import { toggleSpeak, useIsPlaying } from '@/services/speech/tts';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { radii } from '@/theme/tokens';
import { logWarn } from '@/utils/log';

const SPEAK_ID = 'voice-translation';

function copy(text: string): void {
  Clipboard.setStringAsync(text).then(
    () => showToast('Copied'),
    (error: unknown) => logWarn('Could not copy the translation', error),
  );
}

export interface VoiceTranslationCardProps {
  target: LanguageCode;
  result: TranslateResult | undefined;
  /** The result belongs to a shorter transcript while the longer one is translated. */
  stale: boolean;
  error: unknown;
  onRetry: () => void;
  style?: StyleProp<ViewStyle>;
}

/** The ink card with the translation of what was heard: loading, error and result states. */
export function VoiceTranslationCard({ target, result, stale, error, onRetry, style }: VoiceTranslationCardProps) {
  const styles = useStyles();
  const showPronunciation = useSettings((state) => state.showPronunciation);
  const playing = useIsPlaying(SPEAK_ID);

  const demo = result?.isDemo ? (
    <View style={styles.demo}>
      <Text variant="mono" tone="onInkMuted">
        Demo
      </Text>
    </View>
  ) : null;

  return (
    <InkCard label={languageLabel(target)} headerRight={demo} style={style} testID="voice-translation">
      {error ? (
        <InlineError tone="ink" error={toUserFacingError(error)} onRetry={onRetry} />
      ) : result ? (
        <View style={stale && styles.stale} accessibilityLiveRegion="polite">
          <Text variant="translation" tone="onInk" selectable>
            {result.text}
          </Text>
          {showPronunciation && result.pronunciation ? (
            <Text variant="mono" tone="onInkMuted" style={styles.pronunciation}>
              {result.pronunciation}
            </Text>
          ) : null}
          <View style={styles.actions}>
            <IconButton
              icon={playing ? Square : Volume2}
              label={playing ? 'Stop reading aloud' : 'Listen'}
              variant="translucent"
              selected={playing}
              onPress={() => toggleSpeak({ id: SPEAK_ID, text: result.text, language: target })}
            />
            <IconButton icon={Copy} label="Copy translation" variant="translucent" onPress={() => copy(result.text)} />
          </View>
        </View>
      ) : (
        <SkeletonLines tone="ink" lines={2} lineHeight={22} />
      )}
    </InkCard>
  );
}

const useStyles = makeStyles((t) => ({
  demo: { backgroundColor: t.colors.inkRaised, borderRadius: radii.tag, paddingHorizontal: 8, paddingVertical: 3 },
  stale: { opacity: 0.55 },
  pronunciation: { marginTop: 10 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 16 },
}));
