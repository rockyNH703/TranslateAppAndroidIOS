import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ArrowRight, AudioLines, Icon } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { InkCard } from '@/components/ui/Card';
import { LanguageTag } from '@/components/ui/Chip';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { LANGUAGES } from '@/features/languages/catalog';
import type { LanguageCode } from '@/services/api/types';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation, layout, radii } from '@/theme/tokens';

/** The greeting composition is drawn on a 390×430 artboard and scaled down to fit narrow or short screens. */
const ART_WIDTH = 390;
const ART_HEIGHT = 430;
/** What the headline, body and button need below the artboard before it starts to shrink. */
const COPY_HEIGHT = 300;
const MIN_SCALE = 0.6;

interface Greeting {
  code: LanguageCode;
  text: string;
  /** Lighter chips sit further back. */
  faint?: boolean;
  top: number;
  left?: number;
  right?: number;
}

const GREETINGS: readonly Greeting[] = [
  { code: 'pt-PT', text: 'Bom dia', left: 27, top: 19 },
  { code: 'sv', text: 'God morgon', right: 39, top: 7, faint: true },
  { code: 'tr', text: 'Günaydın', left: 17, top: 85, faint: true },
  { code: 'ja', text: 'おはよう', right: 69, top: 75 },
  { code: 'es', text: 'Buenos días', left: 31, top: 328 },
  { code: 'it', text: 'Buongiorno', right: 31, top: 321, faint: true },
  { code: 'ko', text: '좋은 아침', left: 169, top: 377 },
];

function GreetingChip({ greeting }: { greeting: Greeting }) {
  const styles = useStyles();
  const { code, text, faint = false, top, left, right } = greeting;
  return (
    <View style={[styles.chip, { top, left, right }]}>
      <LanguageTag code={code} />
      <Text variant="body" weight={faint ? '400' : '500'} tone={faint ? 'muted' : 'default'} maxFontSizeMultiplier={1}>
        {text}
      </Text>
    </View>
  );
}

export function WelcomeScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const stageWidth = Math.min(width, layout.maxContentWidth + 2 * layout.screenMargin);
  const fitHeight = (height - insets.top - insets.bottom - COPY_HEIGHT) / ART_HEIGHT;
  const scale = Math.min(1, stageWidth / ART_WIDTH, Math.max(MIN_SCALE, fitHeight));

  return (
    <Screen
      edges={['top', 'bottom']}
      contentContainerStyle={styles.content}
      footer={
        <Button
          label="Get started"
          icon={ArrowRight}
          iconPosition="end"
          onPress={() => router.push('/onboarding/languages')}
        />
      }>
      <View style={[styles.stage, { height: ART_HEIGHT * scale }]}>
        <View
          style={[
            styles.art,
            { left: (stageWidth - ART_WIDTH) / 2, top: (ART_HEIGHT * scale - ART_HEIGHT) / 2, transform: [{ scale }] },
          ]}>
          <View style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {GREETINGS.map((greeting) => (
              <GreetingChip key={greeting.code} greeting={greeting} />
            ))}
          </View>
          <View
            style={styles.card}
            accessible
            accessibilityRole="image"
            accessibilityLabel="Example translation: good morning in French is bonjour">
            <InkCard label="English to French">
              <Text variant="largeTitle" tone="onInk" style={styles.bonjour} maxFontSizeMultiplier={1}>
                Bonjour
              </Text>
              <View style={styles.cardFoot}>
                <Text variant="body" tone="onInkMuted" maxFontSizeMultiplier={1}>
                  Good morning
                </Text>
                <Icon icon={AudioLines} size={26} color={colors.accent} />
              </View>
            </InkCard>
          </View>
        </View>
      </View>

      <Text variant="largeTitle" accessibilityRole="header" style={styles.headline}>
        Every word,{' '}
        <Text variant="largeTitle" italic tone="accent">
          understood
        </Text>
        .
      </Text>
      <Text variant="body" tone="muted" style={styles.body}>
        Type, speak or hold a conversation in {LANGUAGES.length} languages.
      </Text>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  content: { justifyContent: 'center', paddingTop: 8 },
  stage: { marginHorizontal: -layout.screenMargin },
  art: { position: 'absolute', width: ART_WIDTH, height: ART_HEIGHT },
  chip: {
    position: 'absolute',
    height: 40,
    paddingLeft: 8,
    paddingRight: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    shadowColor: t.colors.shadow,
    ...elevation.card,
  },
  card: { position: 'absolute', left: 50, top: 148, width: 290 },
  bonjour: { fontSize: 40, lineHeight: 48 },
  cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  headline: { marginTop: 24 },
  body: { marginTop: 10 },
}));
