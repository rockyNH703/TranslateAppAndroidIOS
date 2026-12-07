import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView } from 'react-native';
import { z } from 'zod';

import { Button } from '@/components/ui/Button';
import { LanguageTag } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/List';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import { languageLabel } from '@/features/languages/catalog';
import type { LanguageCode } from '@/services/api/types';
import { PHRASEBOOK_TITLE_MAX, useSaved, type Phrasebook } from '@/store/saved';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { layout, radii, sizes } from '@/theme/tokens';

import { PhrasebookNotFound } from './PhrasebookNotFound';

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Give the phrasebook a name.')
  .max(PHRASEBOOK_TITLE_MAX, `Keep the name to ${PHRASEBOOK_TITLE_MAX} characters or fewer.`);

/** /phrasebook/new: creates a phrasebook, or renames the one whose id it is given. */
export function PhrasebookFormScreen({ id }: { id: string | null }) {
  const book = useSaved((state) => (id ? state.phrasebooks.find((item) => item.id === id) : undefined));
  if (id && !book) return <PhrasebookNotFound modal />;
  return <PhrasebookForm book={book ?? null} />;
}

interface LanguageChoiceProps {
  code: LanguageCode;
  selected: boolean;
  onSelect: (code: LanguageCode) => void;
}

/** Chip-shaped radio with the language tag and name. */
function LanguageChoice({ code, selected, onSelect }: LanguageChoiceProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={languageLabel(code)}
      accessibilityState={{ checked: selected }}
      onPress={() => onSelect(code)}
      hitSlop={6}
      style={({ pressed }) => [styles.choice, selected && styles.choiceSelected, pressed && styles.pressed]}>
      <LanguageTag code={code} />
      <Text variant="label" tone={selected ? 'onSecondary' : 'default'} numberOfLines={1}>
        {languageLabel(code)}
      </Text>
    </Pressable>
  );
}

function PhrasebookForm({ book }: { book: Phrasebook | null }) {
  const styles = useStyles();
  const target = useSettings((state) => state.target);
  const recentLanguages = useSettings((state) => state.recentLanguages);
  const myLanguages = useSettings((state) => state.myLanguages);
  const languages = useMemo(
    () => [...new Set([target, ...recentLanguages, ...myLanguages])],
    [target, recentLanguages, myLanguages],
  );
  const [name, setName] = useState(book?.title ?? '');
  const [language, setLanguage] = useState<LanguageCode>(target);
  const [showError, setShowError] = useState(false);

  const parsed = nameSchema.safeParse(name);
  const error = showError && !parsed.success ? (parsed.error.issues[0]?.message ?? null) : null;

  const submit = () => {
    setShowError(true);
    if (!parsed.success) return;
    if (book) {
      useSaved.getState().renamePhrasebook(book.id, parsed.data);
      router.back();
      return;
    }
    const created = useSaved.getState().createPhrasebook(parsed.data, language);
    if (created) router.replace(`/phrasebook/${created.id}`);
  };

  return (
    <Screen
      edges={['top', 'bottom']}
      header={<ScreenHeader left="close" title={book ? 'Rename phrasebook' : 'New phrasebook'} />}
      footer={
        <Button label={book ? 'Save' : 'Create phrasebook'} onPress={submit} disabled={!parsed.success} fullWidth />
      }>
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        onBlur={() => setShowError(true)}
        onSubmitEditing={submit}
        error={error}
        autoFocus
        maxLength={PHRASEBOOK_TITLE_MAX}
        placeholder="Lisbon trip"
        returnKeyType="done"
        style={styles.field}
      />
      {book ? null : (
        <>
          <SectionHeader title="Language" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            accessibilityRole="radiogroup"
            accessibilityLabel="Language"
            style={styles.choicesRow}
            contentContainerStyle={styles.choices}>
            {languages.map((code) => (
              <LanguageChoice key={code} code={code} selected={code === language} onSelect={setLanguage} />
            ))}
          </ScrollView>
          <Text variant="caption" tone="muted" style={styles.hint}>
            Starred phrases in this language can go in this phrasebook.
          </Text>
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  field: { marginTop: 8 },
  // Bleeds to the screen edges so chips scroll out of view instead of being cut at the margin.
  choicesRow: { marginHorizontal: -layout.screenMargin, flexGrow: 0 },
  choices: { paddingHorizontal: layout.screenMargin, paddingVertical: 6, gap: 8 },
  choice: {
    height: sizes.chip,
    paddingLeft: 5,
    paddingRight: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  choiceSelected: { backgroundColor: t.colors.secondary, borderColor: t.colors.secondary },
  pressed: { opacity: 0.8 },
  hint: { marginTop: 10 },
}));
