import { router } from 'expo-router';
import { memo } from 'react';
import { Alert, Pressable, View, type AccessibilityActionEvent, type AccessibilityActionInfo } from 'react-native';

import { Icon, Keyboard, MessagesSquare, Mic, Star, type LucideIcon } from '@/components/icons';
import { IconButton } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { showToast } from '@/components/ui/Toast';
import { languageLabel } from '@/features/languages/catalog';
import { haptic } from '@/platform/haptics';
import { useDraft } from '@/store/draft';
import { useHistory, type HistoryEntry, type HistoryKind } from '@/store/history';
import { useIsSaved, useSaved } from '@/store/saved';
import { useSettings } from '@/store/settings';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { layout } from '@/theme/tokens';
import { truncate } from '@/utils/text';

import { CardSegment } from './CardSegment';
import { formatTime, historyMeta, plural, type SegmentPosition } from './historyList';

const KIND_ICON: Record<HistoryKind, LucideIcon> = { text: Keyboard, voice: Mic, conversation: MessagesSquare };
const KIND_LABEL: Record<HistoryKind, string> = { text: 'Typed', voice: 'Voice', conversation: 'Conversation' };
const DELETE_ACTION: AccessibilityActionInfo = { name: 'delete', label: 'Delete' };

function openEntry(entry: HistoryEntry): void {
  if (entry.kind === 'conversation') {
    router.push(`/translation/${entry.id}`);
    return;
  }
  // The Translate tab picks up the pair and the text and translates it again.
  useSettings.setState({ source: entry.source, target: entry.target });
  useDraft.getState().setText(entry.sourceText);
  router.navigate('/');
}

function toggleSaved(entry: HistoryEntry): void {
  const saved = useSaved.getState().toggle({
    source: entry.source,
    target: entry.target,
    sourceText: entry.sourceText,
    translatedText: entry.translatedText,
    pronunciation: entry.pronunciation,
  });
  haptic(saved ? 'success' : 'selection');
  showToast(saved ? 'Saved' : 'Removed from saved');
}

function confirmDelete(entry: HistoryEntry): void {
  Alert.alert('Delete this translation?', truncate(entry.sourceText, 120), [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Delete',
      style: 'destructive',
      onPress: () => {
        useHistory.getState().remove(entry.id);
        showToast('Deleted');
      },
    },
  ]);
}

export interface HistoryRowProps {
  entry: HistoryEntry;
  position: SegmentPosition;
}

/** A history entry as one segment of its day's card. Tap reopens it; long press (or the a11y action) deletes it. */
export const HistoryRow = memo(function HistoryRow({ entry, position }: HistoryRowProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const saved = useIsSaved(entry.source, entry.target, entry.sourceText);
  const isConversation = entry.kind === 'conversation';
  const subtitle = isConversation ? `Conversation, ${plural(entry.turns?.length ?? 0, 'turn')}` : entry.translatedText;
  const saveLabel = saved ? 'Remove from saved' : 'Save phrase';
  const pair = `${languageLabel(entry.source)} ${isConversation ? 'and' : 'to'} ${languageLabel(entry.target)}`;
  const label = [
    KIND_LABEL[entry.kind],
    pair,
    formatTime(entry.updatedAt),
    entry.sourceText,
    subtitle,
    entry.isDemo ? 'Demo' : null,
    saved ? 'Saved' : null,
  ]
    .filter(Boolean)
    .join(', ');
  // A conversation is not a phrase, so it has no star.
  const actions: AccessibilityActionInfo[] = isConversation
    ? [DELETE_ACTION]
    : [DELETE_ACTION, { name: 'save', label: saveLabel }];

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'delete') confirmDelete(entry);
    else if (event.nativeEvent.actionName === 'save') toggleSaved(entry);
  };

  return (
    <CardSegment position={position}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={isConversation ? 'Opens the conversation' : 'Opens it in Translate'}
        accessibilityActions={actions}
        onAccessibilityAction={onAccessibilityAction}
        onPress={() => openEntry(entry)}
        onLongPress={() => confirmDelete(entry)}
        testID={`history-row-${entry.id}`}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.kind}>
          <Icon icon={KIND_ICON[entry.kind]} color={colors.text} />
        </View>
        <View style={styles.body}>
          <View style={styles.metaLine}>
            <Text variant="mono" tone="muted" numberOfLines={1} style={styles.meta}>
              {historyMeta(entry)}
            </Text>
            {entry.isDemo ? (
              <Text variant="caption" tone="accent">
                Demo
              </Text>
            ) : null}
          </View>
          <Text variant="bodyStrong" numberOfLines={1}>
            {entry.sourceText}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
        {isConversation ? null : (
          // Screen readers reach the star through the row's "save" action instead.
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <IconButton
              icon={Star}
              label={saveLabel}
              variant="ghost"
              size={36}
              iconSize={18}
              iconColor={saved ? colors.accent : colors.textSubtle}
              iconFill={saved ? colors.accent : undefined}
              selected={saved}
              onPress={() => toggleSaved(entry)}
              testID={`history-star-${entry.id}`}
            />
          </View>
        )}
      </Pressable>
    </CardSegment>
  );
});

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: 72,
    paddingHorizontal: layout.cardPadding,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pressed: { backgroundColor: t.colors.surfaceMuted },
  kind: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: t.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 2 },
  // Wraps "Demo" under the pair and time on narrow screens instead of cutting the time off.
  metaLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  meta: { flexShrink: 1 },
}));
