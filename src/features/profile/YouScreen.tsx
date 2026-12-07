import { router } from 'expo-router';
import { View } from 'react-native';

import { BookOpen, Clock, Icon, Languages, Settings, type LucideIcon } from '@/components/icons';
import { Button, IconButton } from '@/components/ui/Button';
import { Card, InkCard } from '@/components/ui/Card';
import { LanguageTag } from '@/components/ui/Chip';
import { ListGroup, ListRow } from '@/components/ui/List';
import { LargeTitleHeader, Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { getLanguage } from '@/features/languages/catalog';
import { splitMyLanguages } from '@/features/onboarding/languageRoles';
import { useServiceMode } from '@/services/api/translationService';
import type { LanguageCode } from '@/services/api/types';
import { useHistory } from '@/store/history';
import { useSaved } from '@/store/saved';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { layout, radii } from '@/theme/tokens';

import { dayStreak, wordsThisMonth } from './stats';

/** numberOfLines 0 means no limit: menu titles wrap at large text sizes instead of being cut off. */
const WRAP = 0;

/** "English", "English and Swedish", "English, Swedish and Danish" (regional variants share one name). */
function listNames(codes: readonly LanguageCode[]): string {
  const names = [...new Set(codes.map((code) => getLanguage(code)?.name ?? code))];
  return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

interface StatProps {
  value: number;
  label: string;
}

function Stat({ value, label }: StatProps) {
  const styles = useStyles();
  const formatted = value.toLocaleString();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${formatted} ${label}`}>
      <Text variant="heading" style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.4}>
        {formatted}
      </Text>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

function MenuIcon({ icon }: { icon: LucideIcon }) {
  const styles = useStyles();
  return (
    <View style={styles.menuIcon}>
      <Icon icon={icon} size={18} />
    </View>
  );
}

export function YouScreen() {
  const styles = useStyles();
  const myLanguages = useSettings((state) => state.myLanguages);
  const target = useSettings((state) => state.target);
  const entries = useHistory((state) => state.entries);
  const phraseCount = useSaved((state) => state.phrases.length);
  const phrasebookCount = useSaved((state) => state.phrasebooks.length);
  const connected = useServiceMode() === 'http';

  const { speak, learn } = splitMyLanguages(myLanguages, target);
  const caption = speak.length
    ? [`You speak ${listNames(speak)}`, learn.length ? `learning ${listNames(learn)}` : null].filter(Boolean).join(' · ')
    : null;
  // shortcut: the numbers refresh when history changes, not at midnight; re-read on tab focus if that ever shows.
  const words = wordsThisMonth(entries);
  const streak = dayStreak(entries);

  return (
    <Screen
      header={
        <LargeTitleHeader
          title="You"
          right={<IconButton icon={Settings} label="Settings" onPress={() => router.push('/settings')} />}
        />
      }>
      <View style={styles.languages}>
        {caption ? (
          <Text variant="body" tone="muted" accessibilityLabel={caption.replace(' · ', ', ')}>
            {caption}
          </Text>
        ) : null}
        <View style={styles.tags}>
          {speak.map((code) => (
            <LanguageTag key={code} code={code} variant="muted" />
          ))}
          {learn.map((code) => (
            <LanguageTag key={code} code={code} variant="accent" />
          ))}
        </View>
      </View>

      <Card padded={false} style={styles.stats}>
        <Stat value={words} label={words === 1 ? 'word this month' : 'words this month'} />
        <View style={styles.divider} />
        <Stat value={streak} label="day streak" />
        <View style={styles.divider} />
        <Stat value={phraseCount} label={phraseCount === 1 ? 'phrase saved' : 'phrases saved'} />
      </Card>

      <InkCard label="Translation service" style={styles.block}>
        {connected ? (
          <Text variant="translationSmall" tone="onInk">
            Connected to your translation service
          </Text>
        ) : (
          <>
            <Text variant="translationSmall" tone="onInk">
              Demo mode
            </Text>
            <Text variant="caption" tone="onInkMuted" style={styles.inkText}>
              Sample phrases translate for real. Anything else shows a placeholder until the API is connected.
            </Text>
            <Button
              label="Translation service"
              variant="outline"
              size="sm"
              onPress={() => router.push('/connection')}
              style={styles.connect}
            />
          </>
        )}
      </InkCard>

      <ListGroup style={styles.block}>
        <ListRow
          title="Settings"
          titleLines={WRAP}
          left={<MenuIcon icon={Settings} />}
          chevron
          onPress={() => router.push('/settings')}
        />
        <ListRow
          title="My languages"
          titleLines={WRAP}
          left={<MenuIcon icon={Languages} />}
          value={String(myLanguages.length)}
          chevron
          onPress={() => router.push('/my-languages')}
        />
        <ListRow
          title="Phrasebooks"
          titleLines={WRAP}
          left={<MenuIcon icon={BookOpen} />}
          value={String(phrasebookCount)}
          chevron
          onPress={() => router.navigate('/saved')}
        />
        <ListRow
          title="History"
          titleLines={WRAP}
          left={<MenuIcon icon={Clock} />}
          value={String(entries.length)}
          chevron
          onPress={() => router.navigate('/history')}
        />
      </ListGroup>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  languages: { gap: 10, paddingTop: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stats: { flexDirection: 'row', marginTop: 20 },
  stat: { flex: 1, paddingHorizontal: 14, paddingVertical: 14, gap: 2 },
  statValue: { fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  divider: { width: 1, backgroundColor: t.colors.border },
  block: { marginTop: layout.cardGap },
  inkText: { marginTop: 6 },
  connect: { alignSelf: 'flex-start', marginTop: 14 },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.tag,
    backgroundColor: t.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
