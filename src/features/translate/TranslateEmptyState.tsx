import { router } from 'expo-router';
import { View } from 'react-native';

import { BookOpen, Icon, MessagesSquare, Mic, type LucideIcon } from '@/components/icons';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/List';
import { Text } from '@/components/ui/Text';
import { displayCode, languageLabel } from '@/features/languages/catalog';
import { SAMPLE_PHRASES } from '@/services/api/samplePhrases';
import { useServiceMode } from '@/services/api/translationService';
import { useDraft } from '@/store/draft';
import { useHistory, type HistoryEntry } from '@/store/history';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { layout } from '@/theme/tokens';

const RECENT_COUNT = 3;
/** Phrases the demo adapter translates for real (hand-checked); offered in mock mode only. */
const SAMPLES = SAMPLE_PHRASES.slice(0, 3).map((phrase) => phrase.en.text);

/** What the Translate tab shows before anything is typed: shortcuts, then recent translations or sample phrases. */
export function TranslateEmptyState() {
  const styles = useStyles();
  const mode = useServiceMode();
  const entries = useHistory((state) => state.entries);
  // Conversations live in History; tapping a recent row reloads text, which only makes sense for typed/spoken text.
  const recent = entries.filter((entry) => entry.kind !== 'conversation').slice(0, RECENT_COUNT);
  const showSamples = recent.length === 0 && mode === 'mock';

  return (
    <View>
      <View style={styles.tiles}>
        <QuickTile
          icon={Mic}
          label="Voice"
          hint="Translate what you say"
          onPress={() => router.push({ pathname: '/voice', params: { listen: '1' } })}
        />
        <QuickTile
          icon={MessagesSquare}
          label="Conversation"
          hint="Talk with someone face to face"
          onPress={() => router.push('/conversation')}
        />
        <QuickTile icon={BookOpen} label="Phrasebooks" hint="Opens your saved phrases" onPress={() => router.navigate('/saved')} />
      </View>

      {recent.length > 0 ? (
        <>
          <SectionHeader title="Recent" />
          <ListGroup>
            {recent.map((entry) => (
              <RecentRow key={entry.id} entry={entry} />
            ))}
          </ListGroup>
        </>
      ) : null}

      {showSamples ? (
        <>
          <SectionHeader title="Try a sample phrase" />
          <View style={styles.samples}>
            {SAMPLES.map((text) => (
              <Chip key={text} label={text} accessibilityLabel={`Sample phrase: ${text}`} onPress={() => loadSample(text)} />
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

function loadSample(text: string): void {
  useSettings.getState().setSource('en');
  useDraft.getState().setText(text);
}

function loadEntry(entry: HistoryEntry): void {
  useSettings.setState({ source: entry.source, target: entry.target });
  useDraft.getState().setText(entry.sourceText);
}

function RecentRow({ entry }: { entry: HistoryEntry }) {
  // The real API may not name an auto-detected language, so the source can be 'auto'.
  const known = entry.source !== 'auto';
  return (
    <ListRow
      meta={known ? `${displayCode(entry.source)} to ${displayCode(entry.target)}` : `To ${displayCode(entry.target)}`}
      title={entry.sourceText}
      subtitle={entry.translatedText}
      chevron
      onPress={() => loadEntry(entry)}
      accessibilityLabel={`${known ? `${languageLabel(entry.source)} to ` : 'To '}${languageLabel(entry.target)}: ${entry.sourceText}, ${entry.translatedText}`}
      accessibilityHint="Puts this text back in the translator"
    />
  );
}

interface QuickTileProps {
  icon: LucideIcon;
  label: string;
  hint: string;
  onPress: () => void;
}

function QuickTile({ icon, label, hint, onPress }: QuickTileProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Card onPress={onPress} accessibilityLabel={label} accessibilityHint={hint} style={styles.tile}>
      <Icon icon={icon} size={22} color={colors.accent} />
      {/* 13pt fits "Conversation" in a third of a 390pt screen; native shrinks it further on 320pt screens. */}
      <Text variant="caption" weight="500" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {label}
      </Text>
    </Card>
  );
}

const useStyles = makeStyles(() => ({
  tiles: { flexDirection: 'row', gap: layout.cardGap },
  tile: { flex: 1, minHeight: 76, gap: 10, paddingHorizontal: 10, paddingVertical: 14 },
  samples: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
