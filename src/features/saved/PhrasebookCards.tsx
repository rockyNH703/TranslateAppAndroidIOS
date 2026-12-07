import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, Plus } from '@/components/icons';
import { CornerBracket } from '@/components/ui/Card';
import { LanguageTag } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { plural } from '@/features/history/historyList';
import { languageLabel } from '@/features/languages/catalog';
import type { Phrasebook } from '@/store/saved';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { radii } from '@/theme/tokens';

const CARD_WIDTH = 150;
const CARD_HEIGHT = 168;

export interface PhrasebookCardProps {
  book: Phrasebook;
  count: number;
}

/** Ink tile for one phrasebook (Glossa uses a photo here; we keep the ink surface). */
export const PhrasebookCard = memo(function PhrasebookCard({ book, count }: PhrasebookCardProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${book.title}, ${languageLabel(book.language)}, ${plural(count, 'phrase')}`}
      accessibilityHint="Opens the phrasebook"
      onPress={() => router.push(`/phrasebook/${book.id}`)}
      style={({ pressed }) => [styles.card, styles.ink, pressed && styles.pressed]}>
      <View style={styles.top}>
        <CornerBracket />
        <LanguageTag code={book.language} variant="onInk" />
      </View>
      <View style={styles.bottom}>
        <Text variant="translationSmall" tone="onInk" numberOfLines={2} style={styles.title}>
          {book.title}
        </Text>
        <Text variant="caption" tone="onInkMuted">
          {plural(count, 'phrase')}
        </Text>
      </View>
    </Pressable>
  );
});

/** Dashed tile at the end of the row: the way to start a phrasebook. */
export function NewPhrasebookCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="New phrasebook"
      onPress={() => router.push('/phrasebook/new')}
      style={({ pressed }) => [styles.card, styles.dashed, pressed && styles.pressed]}>
      <View style={styles.plus}>
        <Icon icon={Plus} color={colors.text} />
      </View>
      <Text variant="label" align="center">
        New phrasebook
      </Text>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  card: { width: CARD_WIDTH, height: CARD_HEIGHT, borderRadius: radii.card, padding: 16 },
  ink: { backgroundColor: t.colors.ink, justifyContent: 'space-between' },
  dashed: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    // 3:1 against the page, so the outline reads as a control.
    borderColor: t.colors.textSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bottom: { gap: 4 },
  title: { fontSize: 20, lineHeight: 25 },
  plus: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: t.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
