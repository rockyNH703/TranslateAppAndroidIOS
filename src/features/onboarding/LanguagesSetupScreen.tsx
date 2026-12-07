import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Check, ChevronDown, ChevronLeft, ChevronRight, Icon, Plus } from '@/components/icons';
import { Button, IconButton } from '@/components/ui/Button';
import { LanguageTag } from '@/components/ui/Chip';
import { ListGroup, SectionHeader } from '@/components/ui/List';
import { Screen } from '@/components/ui/Screen';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import { getLanguage, languageLabel, popularLanguages, searchLanguages } from '@/features/languages/catalog';
import type { LanguageCode } from '@/services/api/types';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { radii } from '@/theme/tokens';

import { splitMyLanguages, type LanguageRoles } from './languageRoles';

export type LanguagesSetupMode = 'onboarding' | 'edit';
type Side = keyof LanguageRoles;

const POPULAR = popularLanguages().map((language) => language.code);

interface SetupState {
  /** Chosen languages per side; a language is chosen on one side at most. */
  chosen: LanguageRoles;
  /** Rows per side in display order: the starting ones, then those added through search. */
  rows: LanguageRoles;
}

function unique(codes: readonly LanguageCode[]): LanguageCode[] {
  return [...new Set(codes)];
}

function without(codes: readonly LanguageCode[], code: LanguageCode): LanguageCode[] {
  return codes.filter((item) => item !== code);
}

function initialState(mode: LanguagesSetupMode): SetupState {
  const { myLanguages, target } = useSettings.getState();
  const chosen: LanguageRoles =
    mode === 'edit' ? splitMyLanguages(myLanguages, target) : { speak: myLanguages.slice(0, 1), learn: [] };
  return { chosen, rows: { speak: chosen.speak, learn: unique([...chosen.learn, ...POPULAR]) } };
}

/** Choosing a language on one side releases it from the other. */
function toggle(state: SetupState, side: Side, code: LanguageCode): SetupState {
  const mine = state.chosen[side].includes(code) ? without(state.chosen[side], code) : [...state.chosen[side], code];
  const other = without(state.chosen[side === 'speak' ? 'learn' : 'speak'], code);
  const rows = unique([...state.rows[side], code]);
  return side === 'speak'
    ? { chosen: { speak: mine, learn: other }, rows: { ...state.rows, speak: rows } }
    : { chosen: { speak: other, learn: mine }, rows: { ...state.rows, learn: rows } };
}

interface LanguageRowProps {
  code: LanguageCode;
  checked: boolean;
  main?: boolean;
  onPress: () => void;
}

function LanguageRow({ code, checked, main = false, onPress }: LanguageRowProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const language = getLanguage(code);
  const subtitle = [main ? 'Main language' : null, language?.variant].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={main ? `${languageLabel(code)}, main language` : languageLabel(code)}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <LanguageTag code={code} size="md" />
      <View style={styles.rowBody}>
        <Text variant="bodyStrong">{language?.name ?? code}</Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.check, checked && styles.checked]}>
        {checked ? <Icon icon={Check} size={14} strokeWidth={2.4} color={colors.onAccent} /> : null}
      </View>
    </Pressable>
  );
}

interface LanguageSectionProps {
  title: string;
  codes: readonly LanguageCode[];
  chosen: readonly LanguageCode[];
  main?: LanguageCode;
  searchHint: string;
  onToggle: (code: LanguageCode) => void;
}

function LanguageSection({ title, codes, chosen, main, searchHint, onToggle }: LanguageSectionProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const matches = open ? searchLanguages(query).filter((language) => !codes.includes(language.code)) : [];

  return (
    <>
      <SectionHeader title={title} />
      <ListGroup>
        {codes.map((code) => (
          <LanguageRow
            key={code}
            code={code}
            checked={chosen.includes(code)}
            main={code === main}
            onPress={() => onToggle(code)}
          />
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More languages"
          accessibilityHint={searchHint}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(!open)}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <View style={styles.plus}>
            <Icon icon={Plus} size={16} color={colors.textMuted} />
          </View>
          <Text variant="bodyStrong" style={styles.rowBody}>
            More languages
          </Text>
          <Icon icon={open ? ChevronDown : ChevronRight} size={18} color={colors.textSubtle} />
        </Pressable>
      </ListGroup>
      {open ? (
        <View style={styles.search}>
          <SearchField value={query} onChangeText={setQuery} placeholder="Search languages" autoFocus />
          {matches.length > 0 ? (
            <ListGroup>
              {matches.map((language) => (
                <LanguageRow
                  key={language.code}
                  code={language.code}
                  checked={false}
                  onPress={() => onToggle(language.code)}
                />
              ))}
            </ListGroup>
          ) : (
            <Text variant="caption" tone="muted" accessibilityLiveRegion="polite">
              No other languages match “{query.trim()}”.
            </Text>
          )}
        </View>
      ) : null}
    </>
  );
}

export interface LanguagesSetupScreenProps {
  /** Onboarding step 2, or the "My languages" editor reached from the You tab. */
  mode: LanguagesSetupMode;
}

export function LanguagesSetupScreen({ mode }: LanguagesSetupScreenProps) {
  const styles = useStyles();
  const [state, setState] = useState(() => initialState(mode));
  const { chosen, rows } = state;
  const speak = rows.speak.filter((code) => chosen.speak.includes(code));
  const learn = rows.learn.filter((code) => chosen.learn.includes(code));
  const count = speak.length + learn.length;
  const ready = speak.length > 0 && learn.length > 0;
  const toggleOn = (side: Side) => (code: LanguageCode) => setState((previous) => toggle(previous, side, code));

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(mode === 'edit' ? '/' : '/onboarding/welcome');
  };

  const finish = () => {
    if (mode === 'edit') {
      useSettings.setState({ myLanguages: unique([...speak, ...learn]) });
      goBack();
      return;
    }
    useSettings.getState().completeOnboarding({ speak, learn });
    router.replace('/');
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={
        <View style={styles.header}>
          <IconButton icon={ChevronLeft} label="Back" onPress={goBack} />
          {mode === 'onboarding' ? (
            <View
              style={styles.progress}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Setup progress"
              accessibilityValue={{ text: 'Step 2 of 2' }}>
              <View style={styles.progressFill} />
            </View>
          ) : null}
        </View>
      }
      footer={
        <View style={styles.footer}>
          {ready ? null : (
            <Text variant="caption" tone="muted" align="center">
              Choose at least one language in each list.
            </Text>
          )}
          <Button
            label={mode === 'edit' ? 'Save' : `Continue with ${count} ${count === 1 ? 'language' : 'languages'}`}
            disabled={!ready}
            onPress={finish}
          />
        </View>
      }>
      <Text variant="title" accessibilityRole="header" style={styles.title}>
        {mode === 'edit' ? 'My languages' : 'Which languages do you use?'}
      </Text>
      <Text variant="body" tone="muted" style={styles.subtitle}>
        {mode === 'edit'
          ? 'Choose the languages you speak and the ones you are learning.'
          : 'We set these up as your translation pairs.'}
      </Text>
      <LanguageSection
        title="I speak"
        codes={rows.speak.filter((code) => !chosen.learn.includes(code))}
        chosen={chosen.speak}
        main={speak[0]}
        searchHint="Find another language you speak"
        onToggle={toggleOn('speak')}
      />
      <LanguageSection
        title="I am learning or travelling to"
        codes={rows.learn.filter((code) => !chosen.speak.includes(code))}
        chosen={chosen.learn}
        searchHint="Find a language to learn"
        onToggle={toggleOn('learn')}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  header: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 16 },
  progress: { flex: 1, height: 4, marginRight: 28, borderRadius: 2, backgroundColor: t.colors.border, overflow: 'hidden' },
  progressFill: { width: '100%', height: '100%', backgroundColor: t.colors.accent },
  title: { marginTop: 8 },
  subtitle: { marginTop: 8 },
  row: { minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { backgroundColor: t.colors.surfaceMuted },
  rowBody: { flex: 1, gap: 2 },
  plus: {
    minWidth: 36,
    height: 28,
    borderRadius: radii.tag,
    backgroundColor: t.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: t.colors.textSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: t.colors.accentStrong, borderColor: t.colors.accentStrong },
  search: { marginTop: 12, gap: 12 },
  footer: { gap: 10 },
}));
