import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { PendingTurn, Speaker } from '@/store/conversation';
import { makeStyles } from '@/theme/makeStyles';

const WHO: Record<Speaker, string> = { me: 'You said', them: 'They said' };

export interface TurnBubbleProps {
  turn: PendingTurn;
  onRetry: (turn: PendingTurn) => void;
}

/** One spoken turn: my turns on the right (white, hairline), theirs on the left (muted), translation beneath. */
export function TurnBubble({ turn, onRetry }: TurnBubbleProps) {
  const styles = useStyles();
  return (
    <View style={[styles.bubble, turn.speaker === 'me' ? styles.mine : styles.theirs]}>
      <Text variant="body" accessibilityLabel={`${WHO[turn.speaker]}: ${turn.sourceText}`}>
        {turn.sourceText}
      </Text>
      {turn.status === 'done' ? (
        <Text
          variant="caption"
          tone="muted"
          accessibilityLabel={`Translation: ${turn.translatedText}`}
          accessibilityLiveRegion="polite">
          {turn.translatedText}
        </Text>
      ) : turn.status === 'translating' ? (
        <Text variant="caption" tone="muted">
          Translating
        </Text>
      ) : (
        <View style={styles.failed}>
          <Text variant="caption" tone="danger" accessibilityLiveRegion="polite">
            Not translated
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry translation"
            onPress={() => onRetry(turn)}
            hitSlop={{ top: 14, bottom: 14, left: 10, right: 10 }}>
            <Text variant="caption" tone="accent" weight="600">
              Retry
            </Text>
          </Pressable>
        </View>
      )}
      {turn.status === 'failed' && turn.error ? (
        <Text variant="caption" tone="muted">
          {turn.error}
        </Text>
      ) : null}
    </View>
  );
}

/** What the recognizer is hearing right now, on the speaker's side. */
export function PendingBubble({ speaker, text }: { speaker: Speaker; text: string }) {
  const styles = useStyles();
  return (
    <View style={[styles.bubble, speaker === 'me' ? styles.mine : styles.theirs, styles.pending]} testID="pending-turn">
      <Text variant="body" tone="muted">
        {text || 'Listening'}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bubble: { maxWidth: '86%', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12, gap: 4 },
  mine: { alignSelf: 'flex-end', backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
  theirs: { alignSelf: 'flex-start', backgroundColor: t.colors.surfaceMuted },
  pending: { borderStyle: 'dashed' },
  failed: { flexDirection: 'row', alignItems: 'center', gap: 12 },
}));
