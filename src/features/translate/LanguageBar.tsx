import { router } from 'expo-router';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { ArrowLeftRight } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { LanguageTag } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { getLanguage, languageLabel } from '@/features/languages/catalog';
import type { LanguageCode, SourceLanguage } from '@/services/api/types';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { elevation, radii, sizes } from '@/theme/tokens';

/** Below this window width half of the bar cannot fit a long name (Portuguese) and its code tag. */
const COMPACT_WIDTH = 360;

export interface LanguageBarProps {
  /** Language the last result detected, when the source is "Detect language". */
  detectedSource: LanguageCode | undefined;
  onSwap: () => void;
}

/** Glossa's language pill: source, ink swap button, target. Each half opens the language picker for its side. */
export function LanguageBar({ detectedSource, onSwap }: LanguageBarProps) {
  const styles = useStyles();
  const source = useSettings((state) => state.source);
  const target = useSettings((state) => state.target);
  const canSwap = source !== 'auto' || (detectedSource !== undefined && detectedSource !== target);
  const swapHint = canSwap
    ? undefined
    : detectedSource
      ? 'The detected language is already the target language'
      : 'Available once the language has been detected';

  return (
    <View style={styles.bar}>
      <LanguageButton side="source" code={source} detected={detectedSource} />
      <IconButton
        icon={ArrowLeftRight}
        label="Swap languages"
        variant="ink"
        size={sizes.swap}
        onPress={onSwap}
        disabled={!canSwap}
        accessibilityHint={swapHint}
      />
      <LanguageButton side="target" code={target} />
    </View>
  );
}

interface LanguageButtonProps {
  side: 'source' | 'target';
  code: SourceLanguage;
  detected?: LanguageCode;
}

function LanguageButton({ side, code, detected }: LanguageButtonProps) {
  const styles = useStyles();
  const compact = useWindowDimensions().width < COMPACT_WIDTH;
  const auto = code === 'auto';
  // Compact: the code tag repeats the name, so it goes; with auto-detect it names the detected language, so it stays.
  const tag = auto ? detected : compact ? undefined : code;
  const name = auto ? (compact ? 'Detect' : 'Detect language') : (getLanguage(code)?.name ?? code);
  const spoken = auto ? (detected ? `Detect language, ${languageLabel(detected)} detected` : 'Detect language') : languageLabel(code);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${side === 'source' ? 'Translate from' : 'Translate to'} ${spoken}`}
      accessibilityHint="Opens the language list"
      onPress={() => router.push({ pathname: '/choose-language', params: { side } })}
      style={({ pressed }) => [styles.half, pressed && styles.pressed]}>
      <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>
        {name}
      </Text>
      {tag ? <LanguageTag code={tag} variant={auto ? 'accent' : 'muted'} /> : null}
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  bar: {
    minHeight: sizes.languageBar,
    borderRadius: radii.pill,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    shadowColor: t.colors.shadow,
    ...elevation.card,
  },
  half: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 8,
  },
  name: { flexShrink: 1 },
  pressed: { opacity: 0.6 },
}));
