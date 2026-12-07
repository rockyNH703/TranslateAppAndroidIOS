import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import { Alert, View, type AccessibilityActionInfo } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookOpen, ChevronLeft, Ellipsis, Play, Square } from '@/components/icons';
import { Button, IconButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { showToast } from '@/components/ui/Toast';
import { plural } from '@/features/history/historyList';
import { languageLabel } from '@/features/languages/catalog';
import { speak, stopSpeaking, useIsPlaying, usePlayback } from '@/services/speech/tts';
import { useSaved, type SavedPhrase } from '@/store/saved';
import { makeStyles } from '@/theme/makeStyles';
import { layout } from '@/theme/tokens';
import { truncate } from '@/utils/text';

import { backToSaved, PhrasebookNotFound } from './PhrasebookNotFound';
import { PhraseRow } from './PhraseRow';
import { toPhraseItems, type PhraseItem } from './savedList';

const ROW_ACTIONS: readonly AccessibilityActionInfo[] = [{ name: 'removeFromPhrasebook', label: 'Remove from phrasebook' }];

const keyOf = (item: PhraseItem) => item.key;

function removeFromPhrasebook(phrase: SavedPhrase): void {
  useSaved.getState().movePhrase(phrase.id, null);
  showToast('Removed from phrasebook');
}

function confirmRemove(phrase: SavedPhrase): void {
  Alert.alert(truncate(phrase.translatedText, 80), 'It stays in your saved phrases.', [
    { text: 'Remove from phrasebook', onPress: () => removeFromPhrasebook(phrase) },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

function onRowAction(phrase: SavedPhrase, actionName: string): void {
  if (actionName === 'removeFromPhrasebook') removeFromPhrasebook(phrase);
}

function renderItem({ item }: ListRenderItemInfo<PhraseItem>) {
  return (
    <PhraseRow
      phrase={item.phrase}
      position={item.position}
      actions={ROW_ACTIONS}
      onAction={onRowAction}
      onLongPress={confirmRemove}
    />
  );
}

export function PhrasebookScreen({ id }: { id: string }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const book = useSaved((state) => state.phrasebooks.find((item) => item.id === id));
  const allPhrases = useSaved((state) => state.phrases);
  const phrases = useMemo(() => allPhrases.filter((phrase) => phrase.phrasebookId === id), [allPhrases, id]);
  const items = useMemo(() => toPhraseItems(phrases), [phrases]);
  const playAllId = `book-${id}`;
  const playingAll = useIsPlaying(playAllId);
  const [deleting, setDeleting] = useState(false);

  // "Play all" can run for minutes; it should not outlive the screen that started it.
  useEffect(
    () => () => {
      if (usePlayback.getState().playingId === playAllId) stopSpeaking();
    },
    [playAllId],
  );

  // The delete is committed once the screen has gone, so the page does not turn empty while it slides away.
  useEffect(() => {
    if (!deleting) return undefined;
    return () => useSaved.getState().deletePhrasebook(id);
  }, [deleting, id]);

  if (!book) return <PhrasebookNotFound />;

  const togglePlayAll = () => {
    if (playingAll) {
      stopSpeaking();
      return;
    }
    speak({ id: playAllId, text: phrases.map((phrase) => phrase.translatedText).join('. '), language: book.language });
  };

  const confirmDelete = () => {
    Alert.alert(`Delete ${book.title}?`, 'The phrases in it stay in Saved.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setDeleting(true);
          showToast('Phrasebook deleted');
          backToSaved();
        },
      },
    ]);
  };

  const openMenu = () => {
    Alert.alert(book.title, undefined, [
      { text: 'Rename', onPress: () => router.push({ pathname: '/phrasebook/new', params: { id } }) },
      { text: 'Delete phrasebook', style: 'destructive', onPress: confirmDelete },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <View style={styles.page}>
      {focused ? <StatusBar style="light" /> : null}
      <View style={[styles.hero, { paddingTop: insets.top }]}>
        <View style={styles.column}>
          <View style={styles.heroBar}>
            <IconButton icon={ChevronLeft} label="Back" variant="translucent" onPress={backToSaved} />
            <IconButton icon={Ellipsis} label="Phrasebook options" variant="translucent" onPress={openMenu} />
          </View>
          <Text variant="largeTitle" tone="onInk" accessibilityRole="header" numberOfLines={2} style={styles.title}>
            {book.title}
          </Text>
          <Text variant="caption" tone="onInkMuted">
            {plural(phrases.length, 'phrase')} in {languageLabel(book.language)}
          </Text>
        </View>
      </View>
      <FlashList
        data={items}
        renderItem={renderItem}
        keyExtractor={keyOf}
        ListEmptyComponent={
          <EmptyState
            icon={BookOpen}
            title="No phrases here yet"
            message="Long-press a starred phrase in Saved to add it to this phrasebook."
          />
        }
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />
      <View style={[styles.column, styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Button
          label={playingAll ? 'Stop' : 'Play all'}
          icon={playingAll ? Square : Play}
          variant="outline"
          fullWidth
          disabled={phrases.length === 0}
          accessibilityHint={playingAll ? 'Stops reading aloud' : 'Reads every phrase aloud, one after another'}
          onPress={togglePlayAll}
        />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  page: { flex: 1, backgroundColor: t.colors.background },
  // Full-bleed ink panel that runs under the status bar (Glossa shows a photo here).
  hero: { backgroundColor: t.colors.ink, paddingBottom: 24 },
  column: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: layout.screenMargin,
  },
  heroBar: { height: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { marginTop: 28, marginBottom: 6 },
  list: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  listContent: { paddingTop: 16, paddingBottom: 16 },
  footer: { paddingTop: 12 },
}));
