import { memo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Clock, Copy, Icon, Languages, Share, Square, Star, Volume2, type LucideIcon } from '@/components/icons';
import { Button, IconButton } from '@/components/ui/Button';
import { InkCard } from '@/components/ui/Card';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/List';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { EmptyState, InlineError, SkeletonLines } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { languageLabel } from '@/features/languages/catalog';
import { toUserFacingError } from '@/services/api/errors';
import type { Alternative, LanguageCode, SourceLanguage } from '@/services/api/types';
import { toggleSpeak, useIsPlaying } from '@/services/speech/tts';
import { useDraft } from '@/store/draft';
import { useHistory, type ConversationTurn } from '@/store/history';
import { useIsSaved } from '@/store/saved';
import { SPEECH_RATES, useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { radii } from '@/theme/tokens';

import { copyText, shareText, toggleSavedPhrase } from './translationActions';
import { DemoBadge } from './TranslationResultCard';
import { CURRENT_TRANSLATION_ID, useTranslateRequest } from './useLiveTranslation';
import { useTranslationQuery } from './useTranslationQuery';

/** Full result for the Translate tab's text (`id` "current") or for a history entry. */
export function TranslationDetailScreen({ id }: { id: string | null }) {
  if (id === CURRENT_TRANSLATION_ID) return <CurrentDetail />;
  if (id === null) return <DetailMessage icon={Clock} title="Translation not found" message="This link does not point to a translation." />;
  return <HistoryDetail id={id} />;
}

function CurrentDetail() {
  const text = useDraft((state) => state.text);
  const request = useTranslateRequest(text);
  const query = useTranslationQuery(request);

  if (!request) {
    return (
      <DetailMessage
        icon={Languages}
        title="Nothing to translate yet"
        message="Type or paste text on the Translate tab, then open its details."
      />
    );
  }

  const result = query.isPlaceholderData ? undefined : query.data;
  return (
    <DetailView
      playbackId={CURRENT_TRANSLATION_ID}
      requestedSource={request.source}
      target={request.target}
      sourceText={request.text}
      translation={result}
      pending={
        query.error ? (
          <InlineError tone="ink" error={toUserFacingError(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          <SkeletonLines tone="ink" lines={2} lineHeight={26} />
        )
      }
    />
  );
}

function HistoryDetail({ id }: { id: string }) {
  const entry = useHistory((state) => state.entries.find((item) => item.id === id));
  if (!entry) {
    return <DetailMessage icon={Clock} title="Translation not found" message="It may have been removed from your history." />;
  }
  return (
    <DetailView
      playbackId={entry.id}
      requestedSource={entry.source}
      target={entry.target}
      sourceText={entry.sourceText}
      translation={{ source: entry.source, text: entry.translatedText, pronunciation: entry.pronunciation, isDemo: entry.isDemo }}
      turns={entry.turns}
    />
  );
}

interface DetailMessageProps {
  icon: LucideIcon;
  title: string;
  message: string;
}

function DetailMessage({ icon, title, message }: DetailMessageProps) {
  return (
    <Screen header={<ScreenHeader title="Translation" />} edges={['top', 'bottom']}>
      <EmptyState icon={icon} title={title} message={message} />
    </Screen>
  );
}

interface DetailTranslation {
  /** Resolved source; the real API may answer 'auto' without naming the language. */
  source: SourceLanguage;
  text: string;
  pronunciation?: string;
  isDemo: boolean;
  alternatives?: Alternative[];
}

interface DetailViewProps {
  playbackId: string;
  requestedSource: SourceLanguage;
  target: LanguageCode;
  sourceText: string;
  translation: DetailTranslation | undefined;
  /** Shown in the card while there is no translation (loading or error). */
  pending?: ReactNode;
  turns?: ConversationTurn[];
}

function DetailView({ playbackId, requestedSource, target, sourceText, translation, pending, turns }: DetailViewProps) {
  const styles = useStyles();
  const showPronunciation = useSettings((state) => state.showPronunciation);
  const [slow, setSlow] = useState(false);
  const rate = slow ? SPEECH_RATES.slow : SPEECH_RATES.normal;

  const source = translation?.source ?? requestedSource;
  const sourceTitle = source !== 'auto' ? languageLabel(source) : translation ? 'Detected language' : 'Detect language';
  const sourcePlaybackId = `${playbackId}:source`;
  const sourcePlaying = useIsPlaying(sourcePlaybackId);

  return (
    <Screen header={<ScreenHeader title="Translation" />} edges={['top', 'bottom']}>
      <Text variant="section" tone="muted" style={styles.sourceLabel}>
        {sourceTitle}
      </Text>
      <View style={styles.sourceRow}>
        <Text variant="callout" selectable style={styles.sourceText}>
          {sourceText}
        </Text>
        <IconButton
          icon={sourcePlaying ? Square : Volume2}
          label={sourcePlaying ? 'Stop listening' : 'Listen to the original'}
          variant="ghost"
          selected={sourcePlaying}
          disabled={source === 'auto'}
          accessibilityHint={source === 'auto' ? 'Unavailable until the language is known' : undefined}
          onPress={() => {
            if (source !== 'auto') toggleSpeak({ id: sourcePlaybackId, text: sourceText, language: source, rate });
          }}
        />
      </View>

      <InkCard label={languageLabel(target)} headerRight={translation?.isDemo ? <DemoBadge /> : null} style={styles.card}>
        <View accessibilityLiveRegion="polite">
          {translation ? (
            <>
              <Text variant="translation" tone="onInk" selectable>
                {translation.text}
              </Text>
              {showPronunciation && translation.pronunciation ? (
                <Text variant="mono" tone="onInkMuted" selectable style={styles.pronunciation}>
                  {translation.pronunciation}
                </Text>
              ) : null}
            </>
          ) : (
            pending
          )}
        </View>
        {translation ? (
          <DetailActions
            playbackId={playbackId}
            target={target}
            sourceText={sourceText}
            translation={translation}
            rate={rate}
            onToggleSpeed={() => setSlow((value) => !value)}
          />
        ) : null}
      </InkCard>

      {turns && turns.length > 0 ? (
        <Transcript turns={turns} />
      ) : translation?.alternatives && translation.alternatives.length > 0 ? (
        <>
          <SectionHeader title="Other ways to say it" />
          <ListGroup>
            {translation.alternatives.map((alternative, index) => (
              <AlternativeRow
                key={`${index}:${alternative.text}`}
                playbackId={`${playbackId}:alt:${index}`}
                alternative={alternative}
                language={target}
                rate={rate}
              />
            ))}
          </ListGroup>
        </>
      ) : null}
    </Screen>
  );
}

interface DetailActionsProps {
  playbackId: string;
  target: LanguageCode;
  sourceText: string;
  translation: DetailTranslation;
  rate: number;
  onToggleSpeed: () => void;
}

function DetailActions({ playbackId, target, sourceText, translation, rate, onToggleSpeed }: DetailActionsProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const playing = useIsPlaying(playbackId);
  const saved = useIsSaved(translation.source, target, sourceText);
  const speed = `${rate}×`;

  return (
    <View style={styles.actions}>
      <IconButton icon={Copy} label="Copy translation" variant="onInk" onPress={() => void copyText(translation.text)} />
      <IconButton
        icon={Star}
        label={saved ? 'Remove from saved' : 'Save translation'}
        variant="onInk"
        selected={saved}
        iconColor={saved ? colors.accent : undefined}
        iconFill={saved ? colors.accent : undefined}
        onPress={() =>
          toggleSavedPhrase({
            source: translation.source,
            target,
            sourceText,
            translatedText: translation.text,
            pronunciation: translation.pronunciation,
          })
        }
      />
      <IconButton icon={Share} label="Share translation" variant="onInk" onPress={() => void shareText(translation.text)} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Speech speed ${speed}`}
        accessibilityHint="Switches between normal and slow speech"
        onPress={onToggleSpeed}
        hitSlop={2}
        style={({ pressed }) => [styles.speed, pressed && styles.pressed]}>
        <Text variant="mono" tone="onInk">
          {speed}
        </Text>
      </Pressable>
      <Button
        label={playing ? 'Stop' : 'Listen'}
        icon={playing ? Square : Volume2}
        variant="accent"
        size="sm"
        onPress={() => toggleSpeak({ id: playbackId, text: translation.text, language: target, rate })}
        style={styles.listen}
      />
    </View>
  );
}

interface AlternativeRowProps {
  playbackId: string;
  alternative: Alternative;
  language: LanguageCode;
  rate: number;
}

/** The whole row plays the phrase (a large target); the speaker glyph shows the state. */
const AlternativeRow = memo(function AlternativeRow({ playbackId, alternative, language, rate }: AlternativeRowProps) {
  const { colors } = useTheme();
  const playing = useIsPlaying(playbackId);
  return (
    <ListRow
      title={alternative.text}
      subtitle={alternative.note}
      titleLines={3}
      selected={playing}
      onPress={() => toggleSpeak({ id: playbackId, text: alternative.text, language, rate })}
      accessibilityHint={playing ? 'Stops playback' : 'Plays it aloud'}
      right={<Icon icon={playing ? Square : Volume2} size={18} color={colors.textMuted} />}
    />
  );
});

function Transcript({ turns }: { turns: ConversationTurn[] }) {
  const styles = useStyles();
  return (
    <>
      <SectionHeader title="Conversation" />
      <ListGroup>
        {turns.map((turn) => {
          const speaker = turn.speaker === 'me' ? 'You' : 'Them';
          return (
            <View
              key={turn.id}
              accessible
              accessibilityLabel={`${speaker}: ${turn.sourceText}. Translation: ${turn.translatedText}`}
              style={styles.turn}>
              <Text variant="mono" tone="muted">
                {speaker}
              </Text>
              <Text variant="body">{turn.sourceText}</Text>
              <Text variant="body" tone="muted">
                {turn.translatedText}
              </Text>
            </View>
          );
        })}
      </ListGroup>
    </>
  );
}

const useStyles = makeStyles(() => ({
  sourceLabel: { marginTop: 8 },
  sourceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 6 },
  sourceText: { flex: 1 },
  card: { marginTop: 16 },
  pronunciation: { marginTop: 10 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, marginTop: 18 },
  speed: { minWidth: 44, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  listen: { marginLeft: 'auto' },
  turn: { paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
}));
