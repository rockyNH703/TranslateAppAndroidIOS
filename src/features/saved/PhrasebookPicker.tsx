import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Check, Icon } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { ListGroup, ListRow } from '@/components/ui/List';
import { Text } from '@/components/ui/Text';
import { showToast } from '@/components/ui/Toast';
import { languageLabel } from '@/features/languages/catalog';
import { haptic } from '@/platform/haptics';
import { useSaved, type SavedPhrase } from '@/store/saved';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { layout, radii } from '@/theme/tokens';

export interface PhrasebookPickerProps {
  /** The phrase being filed. Kept while the sheet fades out, so its content does not jump. */
  phrase: SavedPhrase | null;
  visible: boolean;
  onClose: () => void;
}

/**
 * Bottom sheet that files a phrase in a phrasebook of the same language. Not an Alert: Android alerts show at most
 * three buttons, which would silently drop phrasebooks.
 */
export function PhrasebookPicker({ phrase, visible, onClose }: PhrasebookPickerProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const phrasebooks = useSaved((state) => state.phrasebooks);
  const books = useMemo(
    () => (phrase ? phrasebooks.filter((book) => book.language === phrase.target) : []),
    [phrase, phrasebooks],
  );
  const current = phrase?.phrasebookId ?? null;

  const choose = (bookId: string | null) => {
    if (phrase && bookId !== current) {
      useSaved.getState().movePhrase(phrase.id, bookId);
      haptic('selection');
      const book = books.find((item) => item.id === bookId);
      showToast(book ? `Added to ${book.title}` : 'Removed from phrasebook');
    }
    onClose();
  };

  const checkmark = (selected: boolean) => (selected ? <Icon icon={Check} color={colors.accentText} /> : null);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <Text variant="heading" accessibilityRole="header">
            Add to phrasebook
          </Text>
          {phrase ? (
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {phrase.translatedText}
            </Text>
          ) : null}
          <ScrollView style={styles.options} bounces={false}>
            <ListGroup>
              <ListRow
                title="No phrasebook"
                selected={current === null}
                right={checkmark(current === null)}
                onPress={() => choose(null)}
              />
              {books.map((book) => (
                <ListRow
                  key={book.id}
                  title={book.title}
                  selected={current === book.id}
                  right={checkmark(current === book.id)}
                  onPress={() => choose(book.id)}
                />
              ))}
            </ListGroup>
          </ScrollView>
          {phrase && books.length === 0 ? (
            <Text variant="caption" tone="muted">
              You have no phrasebooks in {languageLabel(phrase.target)} yet. Create one first, then add this phrase to it.
            </Text>
          ) : null}
          <Button label="Cancel" variant="ghost" size="md" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((t) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: t.colors.overlay },
  sheet: {
    width: '100%',
    maxWidth: layout.maxContentWidth + 2 * layout.screenMargin,
    maxHeight: '85%',
    alignSelf: 'center',
    backgroundColor: t.colors.background,
    borderTopLeftRadius: radii.card,
    borderTopRightRadius: radii.card,
    paddingHorizontal: layout.screenMargin,
    paddingTop: 20,
    gap: 12,
  },
  // Shrinks (and scrolls) only when there are more phrasebooks than fit.
  options: { flexGrow: 0, flexShrink: 1 },
}));
