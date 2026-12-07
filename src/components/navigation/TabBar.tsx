import { router } from 'expo-router';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Clock, Icon, Languages, Mic, Star, User, type LucideIcon } from '@/components/icons';
import { Text } from '@/components/ui/Text';
import { haptic } from '@/platform/haptics';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { elevation, sizes } from '@/theme/tokens';

type TabButtonProps = TabTriggerSlotProps & {
  icon: LucideIcon;
  label: string;
};

/** Receives onPress/isFocused from TabTrigger's asChild slot (its ref is not needed for a plain button). */
function TabButton({ icon, label, isFocused, ref: _slotRef, ...props }: TabButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      style={styles.tab}>
      <Icon icon={icon} size={22} color={isFocused ? colors.text : colors.textMuted} />
      <Text variant="caption" weight={isFocused ? '600' : '400'} tone={isFocused ? 'default' : 'muted'} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
      <View style={[styles.dot, isFocused && styles.dotActive]} />
    </Pressable>
  );
}

function MicButton() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.micSlot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voice translation"
        accessibilityHint="Opens the microphone to translate what you say"
        onPress={() => {
          haptic('light');
          router.push({ pathname: '/voice', params: { listen: '1' } });
        }}
        style={({ pressed }) => [styles.mic, pressed && styles.micPressed]}
        testID="tab-mic">
        <Icon icon={Mic} size={22} color={colors.onSecondary} />
      </Pressable>
    </View>
  );
}

/** Glossa tab bar: Translate, Saved, a raised ink microphone, History, You. Active tab gets a vermilion dot. */
export function TabBar() {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <TabTrigger name="index" asChild>
        <TabButton icon={Languages} label="Translate" />
      </TabTrigger>
      <TabTrigger name="saved" asChild>
        <TabButton icon={Star} label="Saved" />
      </TabTrigger>
      <MicButton />
      <TabTrigger name="history" asChild>
        <TabButton icon={Clock} label="History" />
      </TabTrigger>
      <TabTrigger name="you" asChild>
        <TabButton icon={User} label="You" />
      </TabTrigger>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: t.colors.background,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: 'center', gap: 3, minHeight: 48, paddingTop: 2 },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
  dotActive: { backgroundColor: t.colors.accent },
  micSlot: { flex: 1, alignItems: 'center' },
  mic: {
    width: sizes.micButton,
    height: sizes.micButton,
    borderRadius: sizes.micButton / 2,
    backgroundColor: t.colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    shadowColor: t.colors.shadow,
    ...elevation.raised,
  },
  micPressed: { transform: [{ scale: 0.96 }] },
}));
