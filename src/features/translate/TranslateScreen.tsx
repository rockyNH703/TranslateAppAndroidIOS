import { router } from 'expo-router';
import { View } from 'react-native';

import { Settings } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { CornerBracket } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useDraft } from '@/store/draft';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { layout } from '@/theme/tokens';

import { LanguageBar } from './LanguageBar';
import { SourceInputCard } from './SourceInputCard';
import { TranslateEmptyState } from './TranslateEmptyState';
import { TranslationResultCard } from './TranslationResultCard';
import { useLiveTranslation } from './useLiveTranslation';

/** The Translate tab (Glossa home): language pair, input, live translation; shortcuts and recents when empty. */
export function TranslateScreen() {
  const styles = useStyles();
  const live = useLiveTranslation();
  const { entry } = live;

  const commit = () => {
    if (entry) useHistory.getState().record(entry);
  };

  const swap = () => {
    commit();
    useSettings.getState().swap(live.detectedSource);
    // As in every translator the translation becomes the new input, unless the user has typed on since it arrived.
    if (entry && live.text.trim() === entry.sourceText) useDraft.getState().setText(entry.translatedText);
  };

  return (
    <Screen testID="translate-screen">
      <View style={styles.content}>
        <Header />
        <LanguageBar detectedSource={live.detectedSource} onSwap={swap} />
        <SourceInputCard detectedSource={live.detectedSource} />
        {live.hasText ? (
          <TranslationResultCard
            result={live.result}
            sourceText={live.request?.text}
            isUpdating={live.isUpdating}
            error={live.error}
            onRetry={live.retry}
            onCommit={commit}
          />
        ) : (
          <TranslateEmptyState />
        )}
      </View>
    </Screen>
  );
}

function Header() {
  const styles = useStyles();
  return (
    <View style={styles.header}>
      <View style={styles.brand}>
        <View style={styles.mark}>
          <CornerBracket size={14} />
        </View>
        <Text variant="title" accessibilityRole="header" numberOfLines={1} style={styles.brandName}>
          Translate
        </Text>
      </View>
      <IconButton icon={Settings} label="Settings" onPress={() => router.push('/settings')} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  content: { gap: layout.cardGap, paddingTop: 4 },
  header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: t.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: { fontSize: 22, lineHeight: 28, flexShrink: 1 },
}));
