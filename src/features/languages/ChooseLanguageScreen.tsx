import { router } from 'expo-router';
import { memo, useCallback, useMemo, useState } from 'react';
import { Pressable, SectionList, View, type SectionListData, type SectionListRenderItemInfo } from 'react-native';

import { Check, Icon, Search, Sparkles } from '@/components/icons';
import { LanguageTag } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/List';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { SearchField } from '@/components/ui/SearchField';
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { SegmentedControl, type SegmentOption } from '@/components/ui/Toggle';
import type { Language, SourceLanguage } from '@/services/api/types';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { radii } from '@/theme/tokens';

import { getLanguage, languageLabel } from './catalog';
import { buildLanguageSections, DETECT_LANGUAGE, type LanguageSection, type LanguageSide } from './languageSections';
import { useAvailableLanguages } from './useAvailableLanguages';

export interface ChooseLanguageScreenProps {
  initialSide: LanguageSide;
}

/** Modal language picker (Glossa "Choose language"): From/To, search, Recent, Popular and All languages. */
export function ChooseLanguageScreen({ initialSide }: ChooseLanguageScreenProps) {
  const styles = useStyles();
  const [side, setSide] = useState<LanguageSide>(initialSide);
  const [query, setQuery] = useState('');
  const source = useSettings((state) => state.source);
  const target = useSettings((state) => state.target);
  const recent = useSettings((state) => state.recentLanguages);
  const { languages, fromService, isLoading } = useAvailableLanguages();
  const selected = side === 'source' ? source : target;

  const sections = useMemo(
    () => buildLanguageSections({ side, query, recent, available: languages }),
    [side, query, recent, languages],
  );

  const onSelect = useCallback(
    (code: SourceLanguage) => {
      const settings = useSettings.getState();
      if (side === 'source') settings.setSource(code);
      else if (code !== DETECT_LANGUAGE.code) settings.setTarget(code);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    },
    [side],
  );

  const renderItem = useCallback(
    ({ item, index, section }: SectionListRenderItemInfo<Language, LanguageSection>) => (
      <LanguageRow
        language={item}
        selected={item.code === selected}
        isFirst={index === 0}
        isLast={index === section.data.length - 1}
        onSelect={onSelect}
      />
    ),
    [selected, onSelect],
  );

  const sides: readonly SegmentOption<LanguageSide>[] = [
    { value: 'source', label: 'From', detail: shortName(source) },
    { value: 'target', label: 'To', detail: shortName(target) },
  ];
  const caption = fromService
    ? 'Showing the languages your translation service supports.'
    : isLoading
      ? 'Checking which languages your translation service supports…'
      : null;

  return (
    <Screen
      scroll={false}
      edges={['top', 'bottom']}
      header={
        <View style={styles.header}>
          <ScreenHeader left="close" title="Choose language" />
          <SegmentedControl options={sides} value={side} onChange={setSide} accessibilityLabel="Language to change" />
          <SearchField value={query} onChangeText={setQuery} placeholder={`Search ${languages.length} languages`} />
          {caption ? (
            <Text variant="caption" tone="muted" style={styles.caption}>
              {caption}
            </Text>
          ) : null}
        </View>
      }>
      <SectionList
        sections={sections}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <EmptyState icon={Search} title="No languages found" message="Check the spelling, or try the language’s own name." />
        }
        contentContainerStyle={styles.list}
        testID="language-list"
      />
    </Screen>
  );
}

function shortName(code: SourceLanguage): string {
  return code === DETECT_LANGUAGE.code ? 'Auto-detect' : (getLanguage(code)?.name ?? code);
}

function keyExtractor(language: Language): string {
  return language.code;
}

function renderSectionHeader({ section }: { section: SectionListData<Language, LanguageSection> }) {
  return section.title ? <SectionHeader title={section.title} /> : null;
}

/** "Português · Portugal": the endonym when it differs from the English name, then the region or script. */
function languageSubtitle(language: Language): string {
  return [language.nativeName !== language.name ? language.nativeName : null, language.variant].filter(Boolean).join(' · ');
}

interface LanguageRowProps {
  language: Language;
  selected: boolean;
  isFirst: boolean;
  isLast: boolean;
  onSelect: (code: SourceLanguage) => void;
}

/** One row of a section card: the first and last rows carry the card's rounded corners. */
const LanguageRow = memo(function LanguageRow({ language, selected, isFirst, isLast, onSelect }: LanguageRowProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const detect = language.code === DETECT_LANGUAGE.code;
  const subtitle = detect ? 'Recognises the language as you type' : languageSubtitle(language);
  const label = detect
    ? language.name
    : [languageLabel(language.code), language.nativeName !== language.name ? language.nativeName : null]
        .filter(Boolean)
        .join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={() => onSelect(language.code)}
      style={({ pressed }) => [
        styles.row,
        isFirst && styles.first,
        isLast && styles.last,
        selected ? styles.selected : pressed && styles.pressed,
      ]}>
      {isFirst ? null : <View style={styles.divider} />}
      {detect ? (
        <View style={[styles.detectTag, selected && styles.detectTagSelected]}>
          <Icon icon={Sparkles} size={16} color={selected ? colors.onAccent : colors.textMuted} />
        </View>
      ) : (
        <LanguageTag code={language.code} variant={selected ? 'selected' : 'muted'} size="md" />
      )}
      <View style={styles.body}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {language.name}
        </Text>
        {subtitle ? (
          // Selected: muted is 4.3:1 on accent-soft. Left-aligned so RTL native names (العربية) stay in the column.
          <Text variant="caption" tone={selected ? 'default' : 'muted'} align="left" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {selected ? <Icon icon={Check} size={20} color={colors.accentText} /> : null}
    </Pressable>
  );
});

const useStyles = makeStyles((t) => ({
  header: { gap: 12, paddingBottom: 4 },
  caption: { marginLeft: 4 },
  list: { paddingBottom: 24 },
  row: {
    minHeight: 60,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: t.colors.surface,
    borderColor: t.colors.border,
    borderLeftWidth: 1,
    borderRightWidth: 1,
  },
  first: { borderTopWidth: 1, borderTopLeftRadius: radii.card, borderTopRightRadius: radii.card },
  last: { borderBottomWidth: 1, borderBottomLeftRadius: radii.card, borderBottomRightRadius: radii.card },
  selected: { backgroundColor: t.colors.accentSoft },
  pressed: { backgroundColor: t.colors.surfaceMuted },
  divider: { position: 'absolute', top: 0, left: 16, right: 16, height: 1, backgroundColor: t.colors.border },
  detectTag: {
    minWidth: 36,
    height: 28,
    borderRadius: radii.tag,
    backgroundColor: t.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detectTagSelected: { backgroundColor: t.colors.accentStrong },
  body: { flex: 1, gap: 2 },
}));
