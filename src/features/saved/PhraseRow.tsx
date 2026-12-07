import { memo } from 'react';
import { Pressable, View, type AccessibilityActionInfo } from 'react-native';

import { Icon, Pause, Play } from '@/components/icons';
import { LanguageTag } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { CardSegment } from '@/features/history/CardSegment';
import type { SegmentPosition } from '@/features/history/historyList';
import { languageLabel } from '@/features/languages/catalog';
import { toggleSpeak, useIsPlaying } from '@/services/speech/tts';
import type { SavedPhrase } from '@/store/saved';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { layout, sizes } from '@/theme/tokens';

export interface PhraseRowProps {
  phrase: SavedPhrase;
  position: SegmentPosition;
  /** Language tag on the right (Saved mixes languages; a phrasebook has one). */
  showLanguage?: boolean;
  /** Secondary actions for screen readers; long press opens the same choices. */
  actions: readonly AccessibilityActionInfo[];
  onAction: (phrase: SavedPhrase, actionName: string) => void;
  onLongPress: (phrase: SavedPhrase) => void;
}

/** A saved phrase as one card segment. The whole row plays and stops the translation; the ink circle shows it. */
export const PhraseRow = memo(function PhraseRow({
  phrase,
  position,
  showLanguage = false,
  actions,
  onAction,
  onLongPress,
}: PhraseRowProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const playing = useIsPlaying(phrase.id);
  const label = [phrase.translatedText, phrase.sourceText, showLanguage ? languageLabel(phrase.target) : null, playing ? 'Playing' : null]
    .filter(Boolean)
    .join(', ');

  return (
    <CardSegment position={position}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={playing ? 'Stops reading it aloud' : 'Reads the translation aloud'}
        accessibilityActions={actions}
        onAccessibilityAction={(event) => onAction(phrase, event.nativeEvent.actionName)}
        onPress={() => toggleSpeak({ id: phrase.id, text: phrase.translatedText, language: phrase.target })}
        onLongPress={() => onLongPress(phrase)}
        testID={`phrase-row-${phrase.id}`}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.play}>
          <Icon icon={playing ? Pause : Play} size={sizes.iconSmall} color={colors.onSecondary} fill={colors.onSecondary} />
        </View>
        <View style={styles.body}>
          <Text variant="bodyStrong" numberOfLines={2}>
            {phrase.translatedText}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {phrase.sourceText}
          </Text>
        </View>
        {showLanguage ? <LanguageTag code={phrase.target} announce /> : null}
      </Pressable>
    </CardSegment>
  );
});

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: 68,
    paddingHorizontal: layout.cardPadding,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: { backgroundColor: t.colors.surfaceMuted },
  play: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: t.colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 2 },
}));
