import { useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { makeStyles } from '@/theme/makeStyles';

import { useGatewayInputLevel } from './useGatewaySpeechRecognizer';
import { normalizeLevel } from './useSpeechRecognizer';

export const BAR_COUNT = 28;
const MIN_BAR = 4;
const MAX_BAR = 56;
/** Reduce Motion: one steady height while listening instead of a moving meter. */
const STILL_BAR = 14;

/** Rolling window of input levels, newest last. */
export function pushLevel(levels: readonly number[], level: number, max: number = BAR_COUNT): number[] {
  return [...levels, level].slice(-max);
}

/** 0–1 level to bar height; the square root keeps quiet speech visible beside loud speech. */
export function barHeight(level: number): number {
  return MIN_BAR + Math.sqrt(Math.max(0, Math.min(1, level))) * (MAX_BAR - MIN_BAR);
}

export interface WaveformProps {
  /** True while the recognizer is listening. Flat, dimmed bars otherwise. */
  active: boolean;
}

/**
 * Input level meter driven by the recognizer's volume events (the native module's, or the gateway stream's PCM),
 * so silence advances as flat bars. Bars not reached yet are dimmed. Decorative: the status line carries the state.
 */
export function Waveform({ active }: WaveformProps) {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const [levels, setLevels] = useState<number[]>([]);

  useSpeechRecognitionEvent('start', () => setLevels([]));
  useSpeechRecognitionEvent('volumechange', (event) => {
    if (!reduceMotion) setLevels((current) => pushLevel(current, normalizeLevel(event.value)));
  });
  // The gateway recognizer reports levels from the PCM it streams (about every 100 ms).
  useGatewayInputLevel((level) => {
    if (!reduceMotion) setLevels((current) => pushLevel(current, level));
  });

  const live = active && !reduceMotion ? levels : [];

  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="waveform">
      {Array.from({ length: BAR_COUNT }, (_, index) => {
        const level = live[index];
        const lit = active && (reduceMotion || level !== undefined);
        const height = !active ? MIN_BAR : reduceMotion ? STILL_BAR : level === undefined ? MIN_BAR : barHeight(level);
        return <View key={index} style={[styles.bar, lit ? styles.lit : styles.dim, { height }]} />;
      })}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  row: {
    height: MAX_BAR,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    paddingHorizontal: 4,
  },
  bar: { width: 3, borderRadius: 1.5 },
  lit: { backgroundColor: t.colors.text },
  dim: { backgroundColor: t.colors.textSubtle, opacity: 0.35 },
}));
