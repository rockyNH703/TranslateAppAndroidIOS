import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { ArrowLeftRight, ArrowRight, Icon, Keyboard, MessagesSquare, X, type LucideIcon } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { languageLabel } from '@/features/languages/catalog';
import { useTranslationQuery } from '@/features/translate/useTranslationQuery';
import { haptic } from '@/platform/haptics';
import type { LanguageCode, TranslateRequest, TranslateResult } from '@/services/api/types';
import { stopSpeaking } from '@/services/speech/tts';
import { useDraft } from '@/store/draft';
import { useHistory } from '@/store/history';
import { concreteSource, useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { layout, radii } from '@/theme/tokens';

import { MicButton } from './MicButton';
import { RecognizerNotice } from './RecognizerNotice';
import { useRecognizer } from './useRecognizer';
import type { RecognizerStatus } from './useSpeechRecognizer';
import { VoiceTranslationCard } from './VoiceTranslationCard';
import { Waveform } from './Waveform';

function close(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/** Hands what was heard to the Translate tab's input (the microphone opens from any tab, typing happens there). */
function typeInstead(spoken: string): void {
  if (spoken) useDraft.getState().setText(spoken);
  router.dismissTo('/');
}

/**
 * Full-screen voice translation. Speech-to-text is the gateway's live recognizer (or the device recognizer in demo
 * mode); it needs a concrete language, so
 * "Detect language" falls back to the first of the person's languages.
 */
export function VoiceScreen() {
  const { listen } = useLocalSearchParams<{ listen?: string }>();
  const source = useSettings((state) => state.source);
  const myLanguages = useSettings((state) => state.myLanguages);
  const language = concreteSource(source, myLanguages);
  // On web any page can link here with listen=1 (+native-intent runs only on iOS and Android), so it waits for a tap.
  const listenOnOpen = listen === '1' && Platform.OS !== 'web';
  // A new spoken language starts a fresh session: the old transcript belongs to the old language.
  return <VoiceSession key={language} language={language} canSwap={source !== 'auto'} listenOnOpen={listenOnOpen} />;
}

/** Keeps one history entry per visit: when more speech extends the transcript, its entry replaces the shorter one. */
function useRecordVoice(result: TranslateResult | undefined, sourceText: string, source: LanguageCode, target: LanguageCode) {
  const ownEntryId = useRef<string | null>(null);
  useEffect(() => {
    if (!result || !sourceText) return;
    const history = useHistory.getState();
    const entry = history.record({
      kind: 'voice',
      source,
      target,
      sourceText,
      translatedText: result.text,
      pronunciation: result.pronunciation,
      isDemo: result.isDemo,
    });
    if (!entry) return;
    if (ownEntryId.current && ownEntryId.current !== entry.id) history.remove(ownEntryId.current);
    // Only an entry created just now belongs to this visit; a merge into an older entry must survive.
    ownEntryId.current = entry.createdAt === entry.updatedAt ? entry.id : null;
  }, [result, sourceText, source, target]);
}

interface VoiceSessionProps {
  language: LanguageCode;
  canSwap: boolean;
  /** True only when an in-app microphone tap opened the screen (`listen=1`); links cannot set it (+native-intent). */
  listenOnOpen: boolean;
}

function VoiceSession({ language, canSwap, listenOnOpen }: VoiceSessionProps) {
  const styles = useStyles();
  const target = useSettings((state) => state.target);
  const formal = useSettings((state) => state.formal);
  const { status, transcript, interim, canAskAgain, errorMessage, start, stop } = useRecognizer({ language });
  const listening = status === 'listening';

  // The person tapped a microphone to get here, so listening starts at once; otherwise it waits for a tap.
  useEffect(() => {
    if (listenOnOpen) void start();
  }, [listenOnOpen, start]);
  useEffect(() => stopSpeaking, []);

  const request: TranslateRequest | null = transcript
    ? { text: transcript, source: language, target, formality: formal ? 'formal' : 'default' }
    : null;
  const query = useTranslationQuery(request);
  const result = query.isPlaceholderData ? undefined : query.data;
  useRecordVoice(result, transcript, language, target);

  const spoken = [transcript, interim].filter(Boolean).join(' ');

  function toggleListening() {
    if (status === 'requesting') return;
    haptic('light');
    if (listening) stop();
    else void start();
  }

  function chooseLanguage() {
    stop();
    router.push({ pathname: '/choose-language', params: { side: 'source' } });
  }

  const header = (
    <VoiceHeader
      source={language}
      target={target}
      canSwap={canSwap}
      onChooseLanguage={chooseLanguage}
      onSwap={() => {
        haptic('selection');
        useSettings.getState().swap();
      }}
    />
  );

  const footer = (
    <View style={styles.footer}>
      <Waveform active={listening} />
      <View style={styles.hintSlot}>
        {listening ? (
          <Text variant="caption" tone="muted" align="center">
            Pause to translate, tap to stop
          </Text>
        ) : null}
      </View>
      <View style={styles.controls}>
        <SideAction icon={Keyboard} label="Type instead" caption="Type" onPress={() => typeInstead(spoken)} />
        <MicButton
          size={88}
          halo
          listening={listening}
          busy={status === 'requesting'}
          disabled={status === 'unavailable'}
          label={listening ? 'Stop listening' : `Speak ${languageLabel(language)}`}
          onPress={toggleListening}
          testID="voice-mic"
        />
        <SideAction
          icon={MessagesSquare}
          label="Talk face to face"
          caption="Talk"
          onPress={() => router.replace('/conversation')}
        />
      </View>
    </View>
  );

  return (
    <Screen edges={['top', 'bottom']} header={header} footer={footer} contentContainerStyle={styles.content}>
      <StatusLine status={status} language={language} />
      <RecognizerNotice
        status={status}
        canAskAgain={canAskAgain}
        errorMessage={errorMessage}
        onRetry={() => void start()}
        onTypeInstead={() => typeInstead(spoken)}
        style={styles.notice}
      />
      {spoken ? (
        <Text variant="callout" style={styles.transcript} selectable>
          {transcript}
          {interim ? (
            <Text variant="callout" tone="muted" style={styles.transcript}>
              {transcript ? ` ${interim}` : interim}
            </Text>
          ) : null}
        </Text>
      ) : null}
      {request ? (
        <VoiceTranslationCard
          target={target}
          result={query.data}
          stale={query.isPlaceholderData}
          error={query.isError && !query.isFetching ? query.error : null}
          onRetry={() => void query.refetch()}
          style={styles.card}
        />
      ) : null}
    </Screen>
  );
}

function StatusLine({ status, language }: { status: RecognizerStatus; language: LanguageCode }) {
  const styles = useStyles();
  if (status === 'listening') {
    return (
      <View style={styles.status} accessible accessibilityLabel="Listening">
        <View style={styles.liveDot} />
        <Text variant="section" tone="accent">
          Listening
        </Text>
      </View>
    );
  }
  if (status !== 'idle' && status !== 'requesting') return null;
  return (
    <Text variant="body" tone="muted" style={styles.prompt}>
      {status === 'requesting' ? 'Starting the microphone' : `Tap the microphone and speak ${languageLabel(language)}`}
    </Text>
  );
}

interface VoiceHeaderProps {
  source: LanguageCode;
  target: LanguageCode;
  canSwap: boolean;
  onChooseLanguage: () => void;
  onSwap: () => void;
}

function VoiceHeader({ source, target, canSwap, onChooseLanguage, onSwap }: VoiceHeaderProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const sourceName = languageLabel(source);
  const targetName = languageLabel(target);
  return (
    <View style={styles.header}>
      <View style={styles.headerSide} />
      <View style={styles.pill}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${sourceName} to ${targetName}`}
          accessibilityHint="Changes the language you speak"
          onPress={onChooseLanguage}
          hitSlop={8}
          style={({ pressed }) => [styles.pillLabel, pressed && styles.pressed]}>
          <Text variant="label" numberOfLines={1} style={styles.pillText}>
            {sourceName}
          </Text>
          <Icon icon={ArrowRight} size={14} color={colors.textMuted} />
          <Text variant="label" numberOfLines={1} style={styles.pillText}>
            {targetName}
          </Text>
        </Pressable>
        <IconButton
          icon={ArrowLeftRight}
          label="Swap languages"
          accessibilityHint={canSwap ? undefined : 'Choose the language you speak first'}
          variant="ink"
          size={30}
          iconSize={14}
          disabled={!canSwap}
          onPress={onSwap}
        />
      </View>
      <View style={[styles.headerSide, styles.headerEnd]}>
        <IconButton icon={X} label="Close" onPress={close} />
      </View>
    </View>
  );
}

interface SideActionProps {
  icon: LucideIcon;
  label: string;
  caption: string;
  onPress: () => void;
}

function SideAction({ icon, label, caption, onPress }: SideActionProps) {
  const styles = useStyles();
  return (
    <View style={styles.side}>
      <IconButton icon={icon} label={label} size={52} onPress={onPress} />
      <Text variant="caption" tone="muted" accessibilityElementsHidden importantForAccessibility="no">
        {caption}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  content: { paddingTop: 8 },
  header: { height: 60, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerSide: { width: layout.minTarget },
  headerEnd: { alignItems: 'flex-end' },
  pill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    minHeight: layout.minTarget,
    paddingLeft: 16,
    paddingRight: 6,
    gap: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  pillLabel: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: layout.minTarget },
  pillText: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  prompt: { marginTop: 12 },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.colors.accent },
  notice: { marginTop: 16 },
  transcript: { fontSize: 27, lineHeight: 35, marginTop: 12 },
  card: { marginTop: 24 },
  footer: { alignItems: 'center', gap: 12 },
  hintSlot: { minHeight: 18, justifyContent: 'center' },
  controls: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    // Room for the mic's halo, which reaches 20pt past the button.
    marginTop: 12,
  },
  side: { alignItems: 'center', gap: 6, width: 72 },
}));
