import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, View, type AccessibilityActionInfo } from 'react-native';

import { Plus, Search, Star } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/List';
import { LargeTitleHeader, Screen } from '@/components/ui/Screen';
import { SearchField } from '@/components/ui/SearchField';
import { EmptyState } from '@/components/ui/States';
import { showToast } from '@/components/ui/Toast';
import { useSaved, type SavedPhrase } from '@/store/saved';
import { makeStyles } from '@/theme/makeStyles';
import { layout } from '@/theme/tokens';
import { truncate } from '@/utils/text';

import { NewPhrasebookCard, PhrasebookCard } from './PhrasebookCards';
import { PhrasebookPicker } from './PhrasebookPicker';
import { PhraseRow } from './PhraseRow';
import { buildPhraseItems, countByPhrasebook, type PhraseItem, type PhraseSort } from './savedList';

/** The search field appears once the list is longer than this. */
const SEARCH_AFTER = 6;

const ROW_ACTIONS: readonly AccessibilityActionInfo[] = [
  { name: 'addToPhrasebook', label: 'Add to phrasebook' },
  { name: 'remove', label: 'Remove' },
];

const keyOf = (item: PhraseItem) => item.key;

function removePhrase(phrase: SavedPhrase): void {
  useSaved.getState().remove(phrase.id);
  showToast('Removed');
}

export function SavedScreen() {
  const styles = useStyles();
  const phrases = useSaved((state) => state.phrases);
  const phrasebooks = useSaved((state) => state.phrasebooks);
  const [sort, setSort] = useState<PhraseSort>('recent');
  const [query, setQuery] = useState('');
  const [filing, setFiling] = useState<SavedPhrase | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const searchable = phrases.length > SEARCH_AFTER;
  const activeQuery = searchable ? query : '';
  const items = useMemo(() => buildPhraseItems(phrases, sort, activeQuery), [phrases, sort, activeQuery]);
  const counts = useMemo(() => countByPhrasebook(phrases), [phrases]);

  const openPicker = useCallback((phrase: SavedPhrase) => {
    setFiling(phrase);
    setPickerOpen(true);
  }, []);

  const openMenu = useCallback(
    (phrase: SavedPhrase) => {
      Alert.alert(truncate(phrase.translatedText, 80), truncate(phrase.sourceText, 120), [
        { text: 'Add to phrasebook…', onPress: () => openPicker(phrase) },
        { text: 'Remove', style: 'destructive', onPress: () => removePhrase(phrase) },
        { text: 'Cancel', style: 'cancel' },
      ]);
    },
    [openPicker],
  );

  const onAction = useCallback(
    (phrase: SavedPhrase, actionName: string) => {
      if (actionName === 'addToPhrasebook') openPicker(phrase);
      else if (actionName === 'remove') removePhrase(phrase);
    },
    [openPicker],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<PhraseItem>) => (
      <PhraseRow
        phrase={item.phrase}
        position={item.position}
        showLanguage
        actions={ROW_ACTIONS}
        onAction={onAction}
        onLongPress={openMenu}
      />
    ),
    [onAction, openMenu],
  );

  const header = (
    <View>
      <SectionHeader title="Phrasebooks" style={styles.gutter} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.books}>
        {phrasebooks.map((book) => (
          <PhrasebookCard key={book.id} book={book} count={counts.get(book.id) ?? 0} />
        ))}
        <NewPhrasebookCard />
      </ScrollView>
      {phrases.length > 0 ? (
        <>
          <SectionHeader
            title={`Starred phrases, ${phrases.length}`}
            style={styles.gutter}
            right={
              <Chip
                label={sort === 'recent' ? 'Recent' : 'A–Z'}
                accessibilityLabel={`Sort: ${sort === 'recent' ? 'most recent' : 'A to Z'}`}
                onPress={() => setSort(sort === 'recent' ? 'az' : 'recent')}
              />
            }
          />
          {searchable ? (
            <SearchField value={query} onChangeText={setQuery} placeholder="Search saved phrases" style={styles.search} />
          ) : null}
        </>
      ) : null}
    </View>
  );

  const empty =
    phrases.length === 0 ? (
      <EmptyState
        icon={Star}
        title="Nothing saved yet"
        message="Tap the star on any translation to keep it here."
        action={{ label: 'Translate something', onPress: () => router.navigate('/') }}
      />
    ) : (
      <EmptyState
        icon={Search}
        title="Nothing matches"
        message="Try another word."
        action={{ label: 'Clear search', onPress: () => setQuery('') }}
      />
    );

  return (
    <Screen scroll={false} contentContainerStyle={styles.flush}>
      <View style={styles.gutter}>
        <LargeTitleHeader
          title="Saved"
          right={<IconButton icon={Plus} label="New phrasebook" onPress={() => router.push('/phrasebook/new')} />}
        />
      </View>
      <FlashList
        data={items}
        renderItem={renderItem}
        keyExtractor={keyOf}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />
      <PhrasebookPicker phrase={filing} visible={pickerOpen} onClose={() => setPickerOpen(false)} />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  // The list and the phrasebook row run edge to edge; their content keeps the 20pt gutter itself.
  flush: { paddingHorizontal: 0 },
  gutter: { paddingHorizontal: layout.screenMargin },
  books: { paddingHorizontal: layout.screenMargin, gap: layout.cardGap },
  search: { marginHorizontal: layout.screenMargin, marginBottom: 12 },
  listContent: { paddingBottom: 24 },
}));
