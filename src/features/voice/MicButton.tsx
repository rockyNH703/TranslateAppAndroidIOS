import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Icon, Mic, Square } from '@/components/icons';
import { makeStyles } from '@/theme/makeStyles';
import { useTheme } from '@/theme/ThemeProvider';
import { layout, motion } from '@/theme/tokens';

const PULSE_MS = 1100;
const HALO_SCALE = 1.45;

export interface MicButtonProps {
  /** The recognizer is live for this button: shows the stop square. */
  listening: boolean;
  /** Waiting for the microphone (permission prompt, start-up). */
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
  /** Spoken name, e.g. "Speak English". */
  label: string;
  hint?: string;
  size?: number;
  tone?: 'accent' | 'ink';
  /** Soft ring that breathes while listening (static with Reduce Motion). */
  halo?: boolean;
  testID?: string;
}

/** Round microphone control: mic when idle, a stop square while listening. */
export function MicButton({
  listening,
  busy = false,
  disabled = false,
  onPress,
  label,
  hint,
  size = 88,
  tone = 'accent',
  halo = false,
  testID,
}: MicButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);
  const showHalo = halo && listening;

  useEffect(() => {
    if (!showHalo || reduceMotion) {
      cancelAnimation(pulse);
      pulse.set(0);
      return;
    }
    pulse.set(withRepeat(withTiming(1, { duration: PULSE_MS, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(pulse);
  }, [showHalo, reduceMotion, pulse]);

  const haloStyle = useAnimatedStyle(() => ({
    opacity: 1 - pulse.get() * 0.4,
    transform: [{ scale: 0.94 + pulse.get() * 0.1 }],
  }));

  const background = tone === 'accent' ? colors.accent : colors.secondary;
  const foreground = tone === 'accent' ? colors.onAccent : colors.onSecondary;
  const haloSize = size * HALO_SCALE;
  const iconSize = Math.round(size * 0.3);

  return (
    <View style={[styles.slot, { width: size, height: size }]}>
      {showHalo ? (
        <Animated.View
          entering={FadeIn.duration(motion.base)}
          exiting={FadeOut.duration(motion.fast)}
          pointerEvents="none"
          style={[
            styles.halo,
            { width: haloSize, height: haloSize, borderRadius: haloSize / 2, left: (size - haloSize) / 2, top: (size - haloSize) / 2 },
            haloStyle,
          ]}
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ selected: listening, busy, disabled }}
        disabled={disabled}
        onPress={onPress}
        hitSlop={Math.max(0, (layout.minTarget - size) / 2)}
        testID={testID}
        style={({ pressed }) => [
          styles.button,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: background },
          pressed && !disabled && styles.pressed,
          (disabled || busy) && styles.muted,
        ]}>
        {listening ? (
          <Icon icon={Square} size={iconSize} color={foreground} fill={foreground} />
        ) : (
          <Icon icon={Mic} size={iconSize} color={foreground} />
        )}
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  slot: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', backgroundColor: t.colors.accentSoft },
  button: { alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.96 }] },
  muted: { opacity: 0.5 },
}));
