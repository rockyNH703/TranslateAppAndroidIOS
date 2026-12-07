import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { Toggle } from '@/components/ui/Toggle';
import { makeStyles } from '@/theme/makeStyles';

export interface ToggleRowProps {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}

/**
 * A row with a switch. Not a ListRow: its non-pressable form makes the whole row one accessibility element, which
 * hides the switch from VoiceOver. Here the switch carries the row title; a subtitle stays readable as text.
 */
export function ToggleRow({ title, subtitle, value, onValueChange }: ToggleRowProps) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <View
        style={styles.body}
        accessible={!!subtitle}
        importantForAccessibility={subtitle ? 'yes' : 'no-hide-descendants'}
        accessibilityElementsHidden={!subtitle}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Toggle value={value} onValueChange={onValueChange} accessibilityLabel={title} />
    </View>
  );
}

export interface ActionRowProps {
  title: string;
  /** Shown under the title and read as the hint, e.g. why the action is unavailable. */
  subtitle?: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

/** A pressable row that can be disabled (ListRow has no disabled state). */
export function ActionRow({ title, subtitle, onPress, disabled = false, destructive = false }: ActionRowProps) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}>
      <View style={styles.body}>
        <Text variant="bodyStrong" tone={destructive ? 'danger' : 'default'}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  body: { flex: 1, gap: 2 },
  pressed: { backgroundColor: t.colors.surfaceMuted },
  disabled: { opacity: 0.4 },
}));
