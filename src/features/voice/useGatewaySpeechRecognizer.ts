import type { AudioStream, AudioStreamBuffer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { AppState } from 'react-native';

import { appConfig } from '@/config/env';
import type { LanguageCode } from '@/services/api/types';
import { ensureSessionToken, invalidateSession } from '@/services/gatewaySession';
import { asrSocketUrl, connectAsr, type AsrConnection, type AsrEnd, type AsrFailure } from '@/services/speech/asrSocket';
import { loadExpoAudio } from '@/services/speech/nativeAudio';
import { ASR_SAMPLE_RATE, createFramer, pcmLevel, toMono16k } from '@/services/speech/pcm';
import { stopSpeaking } from '@/services/speech/tts';
import { logWarn } from '@/utils/log';

import type { RecognizerState, UseSpeechRecognizerOptions } from './useSpeechRecognizer';

/**
 * Live speech-to-text through the TranslateApp gateway (realtime WebSocket, NVIDIA Nemotron behind it): the
 * microphone streams PCM16 16 kHz frames (expo-audio's AudioStream) and partial words arrive while the person
 * speaks. Same state shape and controls as the device recognizer, and the same rhythm: one utterance per session,
 * ending on its final (or on stop, after committing the audio). expo-audio loads on first use (nativeAudio.ts).
 */

const INITIAL: RecognizerState = {
  status: 'idle',
  transcript: '',
  interim: '',
  level: 0,
  errorMessage: null,
  canAskAgain: true,
};

const FAILURE_COPY: Record<Exclude<AsrFailure, 'idle_timeout' | 'max_duration'>, string> = {
  busy: 'Speech recognition is busy right now. Try again in a moment.',
  rate_limited: 'Speech recognition is already running for this phone. Wait a moment, then try again.',
  unauthorized: 'Could not connect to speech recognition. Try again in a moment.',
  connect_failed: 'Could not connect to speech recognition. Check your connection and try again.',
  connect_timeout: 'Speech recognition did not answer. Check your connection and try again.',
  upstream: 'The speech service disconnected. Try again.',
  network: 'The connection dropped while listening. Try again.',
};
const START_FAILED = 'Speech recognition could not start. Try again.';
const MIC_FAILED = 'The microphone is not available. Close other apps that use it and try again.';

/** Input levels for the waveform (the gateway path has no native volume events). */
const levelListeners = new Set<(level: number) => void>();

function emitLevel(level: number): void {
  for (const listener of levelListeners) listener(level);
}

export function useGatewayInputLevel(listener: (level: number) => void): void {
  const ref = useRef(listener);
  useEffect(() => {
    ref.current = listener;
  });
  useEffect(() => {
    const wrapped = (level: number) => ref.current(level);
    levelListeners.add(wrapped);
    return () => {
      levelListeners.delete(wrapped);
    };
  }, []);
}

interface Session {
  conn: AsrConnection | null;
  capture: { stream: AudioStream; remove: () => void } | null;
  framer: ReturnType<typeof createFramer>;
  /** Words still unconfirmed; promoted to final if the session ends before the server confirms them. */
  interim: string;
  heard: boolean;
}

type SetState = Dispatch<SetStateAction<RecognizerState>>;

const append = (transcript: string, text: string) => (transcript ? `${transcript} ${text}` : text);

/** Session lifecycle, outside React: one live session at a time; callbacks from a replaced session are ignored. */
function createController(setState: SetState) {
  let current: Session | null = null;
  let onFinal: ((text: string) => void) | undefined;
  const live = (session: Session) => current === session;

  function stopCapture(session: Session): void {
    const capture = session.capture;
    if (!capture) return;
    session.capture = null;
    capture.remove();
    try {
      capture.stream.stop();
      capture.stream.release();
    } catch (error) {
      logWarn('Could not stop the microphone stream', error);
    }
    emitLevel(0);
    Promise.resolve()
      .then(() => loadExpoAudio().setAudioModeAsync({ allowsRecording: false }))
      .catch((error: unknown) => logWarn('Could not restore the playback audio mode', error));
  }

  function fail(session: Session, message: string): void {
    if (!live(session)) return;
    current = null;
    stopCapture(session);
    session.conn?.close();
    setState((state) => ({ ...state, status: 'error', interim: '', level: 0, errorMessage: message }));
  }

  function onBuffer(session: Session, buffer: AudioStreamBuffer): void {
    if (!live(session)) return;
    const samples = toMono16k(buffer.data, buffer.sampleRate, buffer.channels);
    for (const frame of session.framer.push(samples)) session.conn?.sendAudio(frame);
    const level = pcmLevel(samples);
    emitLevel(level);
    setState((state) => (Math.abs(state.level - level) < 0.02 ? state : { ...state, level }));
  }

  async function startCapture(session: Session): Promise<void> {
    try {
      const audio = loadExpoAudio();
      await audio.setAudioModeAsync({ allowsRecording: true });
      if (!live(session)) return;
      const stream = new audio.AudioModule.AudioStream({ sampleRate: ASR_SAMPLE_RATE, channels: 1, encoding: 'int16' });
      const subscription = stream.addListener('audioStreamBuffer', (buffer) => onBuffer(session, buffer));
      session.capture = { stream, remove: () => subscription.remove() };
      await stream.start();
      if (!live(session)) {
        stopCapture(session);
        return;
      }
      setState((state) => ({ ...state, status: 'listening', errorMessage: null }));
    } catch (error) {
      logWarn('Could not start the microphone stream', error);
      fail(session, MIC_FAILED);
    }
  }

  function settle(session: Session, end: AsrEnd): void {
    current = null;
    const leftover = session.interim;
    if (leftover) onFinal?.(leftover);
    if (end.failure === null || end.failure === 'max_duration' || end.failure === 'idle_timeout') {
      setState((state) => ({
        ...state,
        status: session.heard ? 'idle' : 'no-speech',
        transcript: leftover ? append(state.transcript, leftover) : state.transcript,
        interim: '',
        level: 0,
      }));
      return;
    }
    logWarn(`Gateway speech recognition ended: ${end.failure}`);
    setState((state) => ({
      ...state,
      status: 'error',
      transcript: leftover ? append(state.transcript, leftover) : state.transcript,
      interim: '',
      level: 0,
      errorMessage: FAILURE_COPY[end.failure as keyof typeof FAILURE_COPY],
    }));
  }

  async function onEnd(session: Session, language: LanguageCode, retried: boolean, end: AsrEnd): Promise<void> {
    if (!live(session)) return;
    stopCapture(session);
    const authProblem = end.failure === 'connect_failed' || end.failure === 'unauthorized';
    if (authProblem && !retried && !session.heard) {
      // The token may have been refused at the upgrade: start a new gateway session once, then try again.
      await invalidateSession();
      await connect(session, language, true);
      return;
    }
    settle(session, end);
  }

  async function connect(session: Session, language: LanguageCode, retried: boolean): Promise<void> {
    try {
      const baseUrl = appConfig.apiBaseUrl;
      if (!baseUrl) throw new Error('EXPO_PUBLIC_API_BASE_URL (gateway URL) is not set');
      const token = await ensureSessionToken();
      if (!live(session)) return;
      session.conn = connectAsr({
        url: asrSocketUrl(baseUrl, language),
        token,
        handlers: {
          onOpen: () => void startCapture(session),
          onPartial: (text) => {
            if (!live(session)) return;
            session.heard = true;
            session.interim = text;
            setState((state) => ({ ...state, interim: text }));
          },
          onFinal: (text) => {
            if (!live(session)) return;
            session.heard = true;
            session.interim = '';
            setState((state) => ({ ...state, transcript: append(state.transcript, text), interim: '' }));
            onFinal?.(text);
            // One utterance per session, like the device recognizer: the screens translate each final.
            session.conn?.close();
          },
          onEnd: (end) => void onEnd(session, language, retried, end),
        },
      });
    } catch (error) {
      logWarn('Could not connect to gateway speech recognition', error);
      fail(session, FAILURE_COPY.connect_failed);
    }
  }

  function teardown(): void {
    const session = current;
    current = null;
    if (!session) return;
    stopCapture(session);
    session.conn?.close();
  }

  return {
    /** The screen's latest callback for each final phrase. */
    setOnFinal(callback: ((text: string) => void) | undefined): void {
      onFinal = callback;
    },

    async startIn(language: LanguageCode): Promise<void> {
      stopSpeaking();
      teardown();
      const session: Session = { conn: null, capture: null, framer: createFramer(), interim: '', heard: false };
      current = session;
      setState((state) => ({ ...state, status: 'requesting', errorMessage: null, interim: '', level: 0 }));
      try {
        const permission = await loadExpoAudio().requestRecordingPermissionsAsync();
        if (!live(session)) return;
        if (!permission.granted) {
          current = null;
          setState((state) => ({ ...state, status: 'denied', canAskAgain: permission.canAskAgain }));
          return;
        }
      } catch (error) {
        logWarn('Could not request microphone permission', error);
        fail(session, START_FAILED);
        return;
      }
      await connect(session, language, false);
    },

    /** Stops the microphone and keeps what was heard: the audio is committed and its final still arrives. */
    stop(): void {
      const session = current;
      if (!session) return;
      if (!session.conn) {
        teardown();
        setState((state) => ({ ...state, status: 'idle', level: 0 }));
        return;
      }
      stopCapture(session);
      session.conn.sendAudio(session.framer.flush());
      session.conn.finish();
    },

    reset(): void {
      teardown();
      setState(INITIAL);
    },

    /** The app left the foreground: release the microphone and the socket at once, keeping what was heard. */
    suspend(): void {
      if (!current) return;
      teardown();
      setState((state) => ({ ...state, status: 'idle', interim: '', level: 0 }));
    },

    teardown,
  };
}

export function useGatewaySpeechRecognizer({ language, onFinal }: UseSpeechRecognizerOptions) {
  const [state, setState] = useState<RecognizerState>(INITIAL);
  const [controller] = useState(() => createController(setState));
  useEffect(() => {
    controller.setOnFinal(onFinal);
  });

  useEffect(() => () => controller.teardown(), [controller]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') controller.suspend();
    });
    return () => subscription.remove();
  }, [controller]);

  const startIn = useCallback((lang: LanguageCode) => controller.startIn(lang), [controller]);
  const start = useCallback(() => controller.startIn(language), [controller, language]);
  const stop = useCallback(() => controller.stop(), [controller]);
  const reset = useCallback(() => controller.reset(), [controller]);

  return { ...state, start, startIn, stop, reset };
}
