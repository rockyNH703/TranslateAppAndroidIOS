import { StatusBar } from 'expo-status-bar';
import { useRef } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MessagesSquare, Settings, X } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { CornerBracket } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { Toggle } from '@/components/ui/Toggle';
import { getLanguage, languageLabel } from '@/features/languages/catalog';
import { MicButton } from '@/features/voice/MicButton';
import { RecognizerNotice } from '@/features/voice/RecognizerNotice';
import type { RecognizerStatus } from '@/features/voice/useSpeechRecognizer';
import type { LanguageCode } from '@/services/api/types';
import type { PendingTurn, Speaker } from '@/store/conversation';
import { makeStyles } from '@/theme/makeStyles';
import { elevation, layout, radii } from '@/theme/tokens';

import { PendingBubble, TurnBubble } from './TurnBubble';
import { latestTranslationForThem, useConversationSession } from './useConversationSession';

function shortName(code: LanguageCode): string {
  return getLanguage(code)?.name ?? code;
}

function nativeName(code: LanguageCode): string {
  return getLanguage(code)?.nativeName ?? code;
}

function formatTime(time: number): string {
  return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

/** Two people, one phone: the top half faces the other person (rotated), the bottom half is mine. */
export function ConversationScreen() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const session = useConversationSession();
  const listRef = useRef<FlatList<PendingTurn>>(null);
  const { me, them, turns, status, speaker, interim } = session;
  const listening = status === 'listening';
  const startedAt = turns[0]?.createdAt;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ListenerPanel
        text={latestTranslationForThem(turns)}
        language={them}
        topInset={insets.top}
        onClose={session.close}
        onSettings={session.openSettings}
      />
      <ControlBar
        me={me}
        them={them}
        speaker={speaker}
        status={status}
        autoSpeak={session.autoSpeak}
        onMic={session.toggleMic}
        onLanguage={session.chooseLanguage}
        onAutoSpeak={session.setAutoSpeak}
      />
      <RecognizerNotice
        status={status}
        canAskAgain={session.canAskAgain}
        errorMessage={session.errorMessage}
        onRetry={session.listenAgain}
        onTypeInstead={session.typeInstead}
        style={styles.notice}
      />
      <FlatList
        ref={listRef}
        data={turns}
        keyExtractor={(turn) => turn.id}
        renderItem={({ item }) => <TurnBubble turn={item} onRetry={session.retry} />}
        ListHeaderComponent={
          startedAt ? (
            <Text variant="mono" tone="muted" align="center" accessibilityLabel={`Started at ${formatTime(startedAt)}`}>
              {formatTime(startedAt)}
            </Text>
          ) : undefined
        }
        ListEmptyComponent={
          listening ? undefined : (
            <EmptyState
              icon={MessagesSquare}
              title="Take turns speaking"
              message={`Tap your microphone and speak ${languageLabel(me)}. The other person reads the top half and taps the microphone on the right to answer in ${languageLabel(them)}.`}
            />
          )
        }
        ListFooterComponent={listening ? <PendingBubble speaker={speaker} text={interim} /> : undefined}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: !reduceMotion })}
        style={styles.list}
        contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 16 }]}
      />
    </View>
  );
}

interface ListenerPanelProps {
  text: string | null;
  language: LanguageCode;
  topInset: number;
  onClose: () => void;
  onSettings: () => void;
}

function ListenerPanel({ text, language, topInset, onClose, onSettings }: ListenerPanelProps) {
  const styles = useStyles();
  const name = languageLabel(language);
  return (
    <View style={[styles.panel, { paddingTop: topInset + 8 }]}>
      <View style={styles.panelBar}>
        <IconButton icon={X} label="Close conversation" variant="translucent" onPress={onClose} />
        <IconButton icon={Settings} label="Settings" variant="translucent" onPress={onSettings} />
      </View>
      {/* Turned to face the person across the table; screen readers get the same text from the label. */}
      <View
        style={styles.facing}
        accessible
        accessibilityLabel={
          text ? `Shown to the other person, in ${name}: ${text}` : `The other person’s side. Translations into ${name} appear here.`
        }
        testID="listener-panel">
        <View style={styles.facingHeader}>
          <CornerBracket />
          <Text variant="caption" tone="onInkMuted" numberOfLines={1}>
            {`For you, in ${name}`}
          </Text>
        </View>
        {text ? (
          <Text variant="title" tone="onInk" numberOfLines={6} adjustsFontSizeToFit minimumFontScale={0.6}>
            {text}
          </Text>
        ) : (
          <View style={styles.facingEmpty}>
            <Text variant="title" tone="onInk">
              {nativeName(language)}
            </Text>
            <Text variant="body" tone="onInkMuted">
              Translations for you appear here
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

interface ControlBarProps {
  me: LanguageCode;
  them: LanguageCode;
  speaker: Speaker;
  status: RecognizerStatus;
  autoSpeak: boolean;
  onMic: (who: Speaker) => void;
  onLanguage: (side: 'source' | 'target') => void;
  onAutoSpeak: (value: boolean) => void;
}

function ControlBar({ me, them, speaker, status, autoSpeak, onMic, onLanguage, onAutoSpeak }: ControlBarProps) {
  const styles = useStyles();
  const live = status === 'listening' || status === 'requesting';
  // The active speaker's mic shows its state; the other one waits until the turn is over.
  const micProps = (who: Speaker) => {
    const listening = status === 'listening' && speaker === who;
    return {
      size: 44,
      listening,
      busy: status === 'requesting' && speaker === who,
      disabled: status === 'unavailable' || (live && speaker !== who),
      hint: listening ? 'Stops listening' : undefined,
      onPress: () => onMic(who),
    };
  };

  return (
    <View style={styles.barWrap}>
      <View style={styles.bar}>
        <View style={styles.barSide}>
          <MicButton tone="accent" label={`Speak ${languageLabel(me)}`} {...micProps('me')} />
          <LanguageButton
            text={shortName(me)}
            label={`Your language: ${languageLabel(me)}`}
            hint="Changes the language you speak"
            onPress={() => onLanguage('source')}
          />
        </View>
        <View style={styles.auto}>
          <Toggle value={autoSpeak} onValueChange={onAutoSpeak} accessibilityLabel="Auto speak translations" />
          <Text variant="label" tone="muted" accessibilityElementsHidden importantForAccessibility="no">
            Auto
          </Text>
        </View>
        <View style={[styles.barSide, styles.barEnd]}>
          <LanguageButton
            text={nativeName(them)}
            label={`Their language: ${languageLabel(them)}`}
            hint="Changes the other person’s language"
            onPress={() => onLanguage('target')}
          />
          <MicButton tone="ink" label={`Speak ${languageLabel(them)}`} {...micProps('them')} />
        </View>
      </View>
    </View>
  );
}

interface LanguageButtonProps {
  text: string;
  label: string;
  hint: string;
  onPress: () => void;
}

function LanguageButton({ text, label, hint, onPress }: LanguageButtonProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [styles.language, pressed && styles.pressed]}>
      <Text variant="bodyStrong" numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
}

const PANEL_RADIUS = 28;

const useStyles = makeStyles((t) => ({
  screen: { flex: 1, backgroundColor: t.colors.background },
  panel: {
    height: '42%',
    minHeight: 260,
    backgroundColor: t.colors.ink,
    borderBottomLeftRadius: PANEL_RADIUS,
    borderBottomRightRadius: PANEL_RADIUS,
    paddingHorizontal: layout.screenMargin,
    // Room for the control bar, which overlaps the panel's lower edge.
    paddingBottom: 48,
  },
  panelBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  facing: { flex: 1, gap: 12, paddingTop: 16, transform: [{ rotate: '180deg' }] },
  facingHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  facingEmpty: { gap: 6 },
  barWrap: { marginTop: -36, paddingHorizontal: layout.screenMargin, zIndex: 1 },
  bar: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    shadowColor: t.colors.shadow,
    ...elevation.raised,
  },
  barSide: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  barEnd: { justifyContent: 'flex-end' },
  auto: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  language: { flexShrink: 1, minHeight: layout.minTarget, minWidth: layout.minTarget, justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  notice: { marginHorizontal: layout.screenMargin, marginTop: 12 },
  list: { flex: 1, width: '100%', maxWidth: layout.maxContentWidth + 2 * layout.screenMargin, alignSelf: 'center' },
  listContent: { paddingHorizontal: layout.screenMargin, paddingTop: 16, gap: 10, flexGrow: 1 },
}));
