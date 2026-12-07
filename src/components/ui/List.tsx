import { Children, Fragment, type ReactNode } from 'react';
import {
  Pressable,
  View,
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { ChevronRight, Icon } from '@/components/icons';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';

import { Card } from './Card';
import { Text } from './Text';

/** Rows inside one white card, separated by inset hairlines. */
export function ListGroup({ children, style, inset = 16 }: { children: ReactNode; style?: StyleProp<ViewStyle>; inset?: number }) {
  const styles = useStyles();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <Card padded={false} style={[styles.group, style]}>
      {items.map((child, index) => (
        <Fragment key={index}>
          {index > 0 ? <View style={[styles.divider, { marginLeft: inset }]} /> : null}
          {child}
        </Fragment>
      ))}
    </Card>
  );
}

export interface ListRowProps {
  title: string;
  subtitle?: string;
  /** Small mono line above the title, e.g. "EN to PT, 09:38". */
  meta?: string;
  left?: ReactNode;
  right?: ReactNode;
  value?: string;
  chevron?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  destructive?: boolean;
  selected?: boolean;
  titleLines?: number;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  testID?: string;
}

export function ListRow({
  title,
  subtitle,
  meta,
  left,
  right,
  value,
  chevron = false,
  onPress,
  onLongPress,
  destructive = false,
  selected = false,
  titleLines = 1,
  accessibilityLabel,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
  testID,
}: ListRowProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const label = accessibilityLabel ?? [meta, title, subtitle, value].filter(Boolean).join(', ');

  const content = (
    <>
      {left}
      <View style={styles.body}>
        {meta ? (
          <Text variant="mono" tone="muted" numberOfLines={1} style={styles.meta}>
            {meta}
          </Text>
        ) : null}
        <Text variant="bodyStrong" tone={destructive ? 'danger' : 'default'} numberOfLines={titleLines}>
          {title}
        </Text>
        {subtitle ? (
          // Muted text is 4.3:1 on the accent-soft selected fill, so selected rows use the full text colour.
          <Text variant="caption" tone={selected ? 'default' : 'muted'} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="body" tone="muted" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {right}
      {chevron ? <Icon icon={ChevronRight} size={18} color={colors.textSubtle} /> : null}
    </>
  );

  if (!onPress && !onLongPress) {
    return (
      <View
        accessible
        accessibilityLabel={label}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onAccessibilityAction}
        testID={testID}
        style={[styles.row, selected && styles.selected]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected }}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      onPress={onPress}
      onLongPress={onLongPress}
      testID={testID}
      style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}>
      {content}
    </Pressable>
  );
}

export function SectionHeader({ title, right, style }: { title: string; right?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return (
    <View style={[styles.section, style]}>
      <Text variant="section" tone="muted" accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {right}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  group: { overflow: 'hidden' },
  // Glossa insets hairlines on both sides.
  divider: { height: 1, marginRight: 16, backgroundColor: t.colors.border },
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selected: { backgroundColor: t.colors.accentSoft },
  pressed: { backgroundColor: t.colors.surfaceMuted },
  body: { flex: 1, gap: 2 },
  meta: { marginBottom: 1 },
  value: { maxWidth: '45%' },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 22,
    marginBottom: 8,
    minHeight: 20,
  },
  sectionTitle: { flexShrink: 1 },
}));
