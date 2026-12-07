import { router } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { ChevronRight, Copy, Icon, Share, Square, Star, Volume2 } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { InkCard } from '@/components/ui/Card';
import { InlineError, SkeletonLines } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { languageLabel } from '@/features/languages/catalog';
import { toUserFacingError } from '@/services/api/errors';
import type { TranslateResult } from '@/services/api/types';
import { stopSpeaking, toggleSpeak, useIsPlaying, usePlayback } from '@/services/speech/tts';
import { useIsSaved } from '@/store/saved';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { radii } from '@/theme/tokens';

import { copyText, shareText, toggleSavedPhrase } from './translationActions';
import { CURRENT_TRANSLATION_ID, useServiceCapabilities } from './useLiveTranslation';

export interface TranslationResultCardProps {
  result: TranslateResult | undefined;
  /** The text `result` translates (the debounced request). */
  sourceText: string | undefined;
  isUpdating: boolean;
  error: Error | null;
  onRetry: () => void;
  /** Keeps the pair on screen in history; called before every action on it. */
  onCommit: () => void;
}

/** The ink card with the live translation, its loading, error and demo states, and its actions. */
export function TranslationResultCard({ result, sourceText, isUpdating, error, onRetry, onCommit }: TranslationResultCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const target = useSettings((state) => state.target);
  const formal = useSettings((state) => state.formal);
  const showPronunciation = useSettings((state) => state.showPronunciation);
  const supportsFormality = useServiceCapabilities().formality;

  // Speech for a translation that has left the screen would have nothing to stop it with.
  useEffect(
    () => () => {
      if (usePlayback.getState().playingId === CURRENT_TRANSLATION_ID) stopSpeaking();
    },
    [],
  );

  let body: ReactNode;
  if (result) {
    body = (
      <View style={isUpdating && styles.dimmed}>
        <Text variant="translation" tone="onInk" selectable>
          {result.text}
        </Text>
        {showPronunciation && result.pronunciation ? (
          <Text variant="mono" tone="onInkMuted" selectable style={styles.pronunciation}>
            {result.pronunciation}
          </Text>
        ) : null}
      </View>
    );
  } else if (error) {
    body = <InlineError tone="ink" error={toUserFacingError(error)} onRetry={onRetry} />;
  } else {
    body = <SkeletonLines tone="ink" lines={2} lineHeight={24} />;
  }

  return (
    <InkCard
      label={languageLabel(target)}
      testID="translation-result"
      headerRight={
        <View style={styles.headerRight}>
          {isUpdating ? (
            <ActivityIndicator size="small" color={colors.onInkMuted} accessibilityLabel="Updating translation" />
          ) : null}
          {result?.isDemo ? <DemoBadge /> : null}
          {supportsFormality ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Tone: ${formal ? 'formal' : 'informal'}`}
              accessibilityHint={`Switches to ${formal ? 'informal' : 'formal'}`}
              onPress={() => useSettings.getState().update({ formal: !formal })}
              hitSlop={10}
              style={({ pressed }) => [styles.formality, pressed && styles.pressed]}>
              <Text variant="caption" tone="onInk" weight="500">
                {formal ? 'Formal' : 'Informal'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      }>
      <View accessibilityLiveRegion="polite">{body}</View>
      {result && sourceText ? (
        <ResultActions result={result} sourceText={sourceText} disabled={isUpdating} onCommit={onCommit} />
      ) : null}
    </InkCard>
  );
}

/** Honesty label for results from the development mock (never presented as a real translation). */
export function DemoBadge() {
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel="Demo result, not a real translation" style={styles.demo}>
      <Text variant="caption" tone="onInkMuted" weight="500">
        Demo
      </Text>
    </View>
  );
}

interface ResultActionsProps {
  result: TranslateResult;
  sourceText: string;
  disabled: boolean;
  onCommit: () => void;
}

function ResultActions({ result, sourceText, disabled, onCommit }: ResultActionsProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const playing = useIsPlaying(CURRENT_TRANSLATION_ID);
  const saved = useIsSaved(result.source, result.target, sourceText);

  return (
    <View style={styles.actions}>
      <IconButton
        icon={playing ? Square : Volume2}
        label={playing ? 'Stop listening' : 'Listen'}
        variant="onInk"
        selected={playing}
        disabled={disabled}
        onPress={() => {
          onCommit();
          toggleSpeak({ id: CURRENT_TRANSLATION_ID, text: result.text, language: result.target });
        }}
      />
      <IconButton
        icon={Copy}
        label="Copy translation"
        variant="onInk"
        disabled={disabled}
        onPress={() => {
          onCommit();
          void copyText(result.text);
        }}
      />
      <IconButton
        icon={Star}
        label={saved ? 'Remove from saved' : 'Save translation'}
        variant="onInk"
        selected={saved}
        iconColor={saved ? colors.accent : undefined}
        iconFill={saved ? colors.accent : undefined}
        disabled={disabled}
        onPress={() => {
          onCommit();
          toggleSavedPhrase({
            source: result.source,
            target: result.target,
            sourceText,
            translatedText: result.text,
            pronunciation: result.pronunciation,
          });
        }}
      />
      <IconButton
        icon={Share}
        label="Share translation"
        variant="onInk"
        disabled={disabled}
        onPress={() => {
          onCommit();
          void shareText(result.text);
        }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Details"
        accessibilityHint="Opens the full translation"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          onCommit();
          router.push(`/translation/${CURRENT_TRANSLATION_ID}`);
        }}
        hitSlop={4}
        style={({ pressed }) => [styles.details, pressed && styles.pressed, disabled && styles.disabled]}>
        <Text variant="label" tone="onInk">
          Details
        </Text>
        <Icon icon={ChevronRight} size={16} color={colors.onInkMuted} />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  demo: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: radii.pill,
    backgroundColor: t.colors.inkRaised,
    justifyContent: 'center',
  },
  formality: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: t.colors.textSubtle,
    justifyContent: 'center',
  },
  dimmed: { opacity: 0.5 },
  pronunciation: { marginTop: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 16 },
  details: {
    marginLeft: 'auto',
    height: 36,
    paddingLeft: 14,
    paddingRight: 10,
    borderRadius: radii.pill,
    backgroundColor: t.colors.inkRaised,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
}));
