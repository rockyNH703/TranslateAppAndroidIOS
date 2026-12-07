import { FlashList, type ListRenderItemInfo } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import {
  History as HistoryIcon,
  Keyboard,
  MessagesSquare,
  Mic,
  Search,
  Trash2,
  type LucideIcon,
} from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/List';
import { LargeTitleHeader, Screen } from '@/components/ui/Screen';
import { SearchField } from '@/components/ui/SearchField';
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { showToast } from '@/components/ui/Toast';
import { clearSpeechCache } from '@/services/speech/tts';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { layout } from '@/theme/tokens';

import { HistoryRow } from './HistoryRow';
import { buildHistoryItems, countByKind, filterHistory, type HistoryFilter, type HistoryListItem } from './historyList';

const FILTERS: readonly { value: HistoryFilter; label: string; icon?: LucideIcon }[] = [
  { value: 'all', label: 'All' },
  { value: 'text', label: 'Text', icon: Keyboard },
  { value: 'voice', label: 'Voice', icon: Mic },
  { value: 'conversation', label: 'Conversation', icon: MessagesSquare },
];

const keyOf = (item: HistoryListItem) => item.key;
const typeOf = (item: HistoryListItem) => item.type;

function confirmClearAll(): void {
  Alert.alert('Clear all history?', 'This removes every translation saved on this phone.', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Clear',
      style: 'destructive',
      onPress: () => {
        useHistory.getState().clear();
        clearSpeechCache();
        showToast('History cleared');
      },
    },
  ]);
}

interface HistoryEmptyProps {
  hasEntries: boolean;
  saveHistory: boolean;
  onClearFilters: () => void;
}

function HistoryEmpty({ hasEntries, saveHistory, onClearFilters }: HistoryEmptyProps) {
  if (hasEntries) {
    return (
      <EmptyState
        icon={Search}
        title="Nothing matches"
        message="Try another word, or show all translations."
        action={{ label: 'Clear filters', onPress: onClearFilters }}
      />
    );
  }
  if (!saveHistory) {
    return (
      <EmptyState
        icon={HistoryIcon}
        title="History is off"
        message="New translations are not kept on this phone. You can turn history on in Settings."
        action={{ label: 'Open Settings', onPress: () => router.push('/settings') }}
      />
    );
  }
  return (
    <EmptyState
      icon={HistoryIcon}
      title="No translations yet"
      message="Translations you make will show up here."
      action={{ label: 'Start translating', onPress: () => router.navigate('/') }}
    />
  );
}

export function HistoryScreen() {
  const styles = useStyles();
  const entries = useHistory((state) => state.entries);
  const saveHistory = useSettings((state) => state.saveHistory);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const hasEntries = entries.length > 0;
  // Once history is empty, reset search and filter so they do not come back (grabbing the keyboard) when it refills.
  if (!hasEntries && (searchOpen || filter !== 'all')) {
    setSearchOpen(false);
    setFilter('all');
  }
  const activeQuery = searchOpen ? query : '';
  const counts = useMemo(() => countByKind(entries), [entries]);
  const items = useMemo(
    () => buildHistoryItems(filterHistory(entries, filter, activeQuery)),
    [entries, filter, activeQuery],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<HistoryListItem>) =>
      item.type === 'header' ? (
        <SectionHeader title={item.title} style={styles.sectionHeader} />
      ) : (
        <HistoryRow entry={item.entry} position={item.position} />
      ),
    [styles.sectionHeader],
  );

  const toggleSearch = () => {
    setSearchOpen(!searchOpen);
    setQuery('');
  };
  const clearFilters = () => {
    setFilter('all');
    setQuery('');
  };

  return (
    <Screen scroll={false} contentContainerStyle={styles.flush}>
      <View style={styles.gutter}>
        <LargeTitleHeader
          title="History"
          right={
            <>
              <IconButton
                icon={Search}
                label={searchOpen ? 'Close search' : 'Search history'}
                selected={searchOpen}
                disabled={!hasEntries}
                onPress={toggleSearch}
              />
              <IconButton icon={Trash2} label="Clear all history" disabled={!hasEntries} onPress={confirmClearAll} />
            </>
          }
        />
        {searchOpen && hasEntries ? (
          <SearchField
            value={query}
            onChangeText={setQuery}
            placeholder="Search translations"
            autoFocus
            style={styles.search}
          />
        ) : null}
      </View>
      {hasEntries ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.chipsBar}
          contentContainerStyle={styles.chips}>
          {FILTERS.map((option) => (
            <Chip
              key={option.value}
              label={option.label}
              icon={option.icon}
              count={counts[option.value]}
              selected={filter === option.value}
              onPress={() => setFilter(option.value)}
            />
          ))}
        </ScrollView>
      ) : null}
      <FlashList
        data={items}
        renderItem={renderItem}
        keyExtractor={keyOf}
        getItemType={typeOf}
        ListHeaderComponent={
          !saveHistory && hasEntries ? (
            <Text variant="caption" tone="muted" style={styles.notice}>
              History is off, so new translations are not added here.
            </Text>
          ) : null
        }
        ListEmptyComponent={
          <HistoryEmpty hasEntries={hasEntries} saveHistory={saveHistory} onClearFilters={clearFilters} />
        }
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  // The list runs edge to edge (scrollable from the margins); rows and headers keep the 20pt gutter themselves.
  flush: { paddingHorizontal: 0 },
  gutter: { paddingHorizontal: layout.screenMargin },
  search: { marginBottom: 8 },
  chipsBar: { flexGrow: 0 },
  chips: { paddingHorizontal: layout.screenMargin, paddingVertical: 6, gap: 8 },
  notice: { marginHorizontal: layout.screenMargin, marginTop: 12 },
  sectionHeader: { marginHorizontal: layout.screenMargin },
  listContent: { paddingBottom: 24 },
}));
