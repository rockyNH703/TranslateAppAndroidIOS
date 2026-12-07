import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { speechLocale } from '@/features/languages/catalog';
import type { LanguageCode } from '@/services/api/types';
import { stopSpeaking } from '@/services/speech/tts';
import { useSettings } from '@/store/settings';
import { logWarn } from '@/utils/log';

/**
 * Device speech-to-text (iOS Speech framework / Android SpeechRecognizer via expo-speech-recognition).
 * Nothing is simulated: if the OS has no recognizer, or permission is refused, the state says so.
 * A backend speech service can replace this hook later behind the same state shape.
 */

export type RecognizerStatus =
  | 'idle'
  | 'requesting'
  | 'listening'
  | 'denied'
  | 'unavailable'
  | 'no-speech'
  | 'error';

export interface RecognizerState {
  status: RecognizerStatus;
  /** Final text recognised so far in this session. */
  transcript: string;
  /** Words still being recognised (not final). */
  interim: string;
  /** Input level, 0–1, for the waveform. */
  level: number;
  errorMessage: string | null;
  /** False once the user has refused permission permanently (Settings is the only way back). */
  canAskAgain: boolean;
}

const INITIAL: RecognizerState = {
  status: 'idle',
  transcript: '',
  interim: '',
  level: 0,
  errorMessage: null,
  canAskAgain: true,
};

const ERROR_COPY: Partial<Record<string, string>> = {
  network: 'Speech recognition needs a connection on this phone. Try again when you are online.',
  'language-not-supported': 'This phone cannot recognise speech in this language yet.',
  'service-not-allowed': 'Speech recognition is turned off on this phone.',
  busy: 'The speech recogniser is busy. Try again in a moment.',
  'audio-capture': 'The microphone is not available. Close other apps that use it and try again.',
};

/** Maps expo-speech-recognition's volume (-2…10, ≤0 is silence) to 0–1. */
export function normalizeLevel(value: number): number {
  return Math.max(0, Math.min(1, value / 10));
}

export interface UseSpeechRecognizerOptions {
  language: LanguageCode;
  /** Called with each final phrase (once per utterance). */
  onFinal?: (text: string) => void;
}

export function useSpeechRecognizer({ language, onFinal }: UseSpeechRecognizerOptions) {
  const onDeviceSpeech = useSettings((state) => state.onDeviceSpeech);
  const [state, setState] = useState<RecognizerState>(INITIAL);
  const activeRef = useRef(false);

  useSpeechRecognitionEvent('start', () => {
    setState((current) => ({ ...current, status: 'listening', errorMessage: null }));
  });

  useSpeechRecognitionEvent('end', () => {
    activeRef.current = false;
    setState((current) => ({
      ...current,
      status: current.status === 'listening' || current.status === 'requesting' ? 'idle' : current.status,
      interim: '',
      level: 0,
    }));
  });

  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript?.trim() ?? '';
    if (!text) return;
    if (event.isFinal) {
      setState((current) => ({
        ...current,
        transcript: current.transcript ? `${current.transcript} ${text}` : text,
        interim: '',
      }));
      // expo's useEventListener always calls the latest listener, so this is the current onFinal.
      onFinal?.(text);
    } else {
      setState((current) => ({ ...current, interim: text }));
    }
  });

  useSpeechRecognitionEvent('volumechange', (event) => {
    const level = normalizeLevel(event.value);
    setState((current) => (Math.abs(current.level - level) < 0.02 ? current : { ...current, level }));
  });

  useSpeechRecognitionEvent('error', (event) => {
    activeRef.current = false;
    if (event.error === 'aborted') return;
    if (event.error === 'not-allowed') {
      setState((current) => ({ ...current, status: 'denied', level: 0, interim: '' }));
      return;
    }
    if (event.error === 'no-speech' || event.error === 'speech-timeout') {
      setState((current) => ({ ...current, status: 'no-speech', level: 0, interim: '' }));
      return;
    }
    logWarn(`Speech recognition error: ${event.error}`, event.message);
    setState((current) => ({
      ...current,
      status: 'error',
      level: 0,
      interim: '',
      errorMessage: ERROR_COPY[event.error] ?? 'Speech recognition stopped unexpectedly. Try again.',
    }));
  });

  /** Starts listening in a given language (the conversation screen switches speakers per tap). */
  const startIn = useCallback(async (lang: LanguageCode) => {
    stopSpeaking();
    if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
      setState({ ...INITIAL, status: 'unavailable' });
      return;
    }
    setState((current) => ({ ...current, status: 'requesting', errorMessage: null, interim: '' }));
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setState((current) => ({ ...current, status: 'denied', canAskAgain: permission.canAskAgain }));
        return;
      }
      const onDevice = onDeviceSpeech && ExpoSpeechRecognitionModule.supportsOnDeviceRecognition();
      ExpoSpeechRecognitionModule.start({
        lang: speechLocale(lang),
        interimResults: true,
        continuous: false,
        maxAlternatives: 1,
        requiresOnDeviceRecognition: onDevice,
        addsPunctuation: true,
        volumeChangeEventOptions: { enabled: true, intervalMillis: 100 },
      });
      activeRef.current = true;
    } catch (error) {
      logWarn('Could not start speech recognition', error);
      setState((current) => ({
        ...current,
        status: 'error',
        errorMessage: 'Speech recognition could not start. Try again.',
      }));
    }
  }, [onDeviceSpeech]);

  const start = useCallback(() => startIn(language), [startIn, language]);

  /** Stops listening and keeps what was heard (a final result usually follows). */
  const stop = useCallback(() => {
    if (activeRef.current) ExpoSpeechRecognitionModule.stop();
  }, []);

  const reset = useCallback(() => {
    if (activeRef.current) ExpoSpeechRecognitionModule.abort();
    activeRef.current = false;
    setState(INITIAL);
  }, []);

  useEffect(
    () => () => {
      if (activeRef.current) ExpoSpeechRecognitionModule.abort();
    },
    [],
  );

  // The microphone is never left open behind the app: going to the background ends recognition.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background' && activeRef.current) ExpoSpeechRecognitionModule.abort();
    });
    return () => subscription.remove();
  }, []);

  return { ...state, start, startIn, stop, reset };
}
