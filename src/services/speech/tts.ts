import * as Speech from 'expo-speech';
import { create } from 'zustand';

import { speechLocale } from '@/features/languages/catalog';
import { getTranslationService } from '@/services/api/translationService';
import type { LanguageCode } from '@/services/api/types';
import { useSettings } from '@/store/settings';
import { logWarn } from '@/utils/log';

import { deleteSpeechCache, gatewaySpeechFile, playSpeechFile, stopGatewayAudio } from './gatewayTts';

/**
 * Text-to-speech. With the gateway configured ('http' mode) the gateway's voices read the text (cached MP3 played
 * with expo-audio); any gateway failure falls back to the OS voice. In demo ('mock') mode only the OS voices
 * (expo-speech) are used: real, offline-capable, no extra download.
 */

interface PlaybackState {
  /** Id of the item being read aloud, so lists can show a pause icon on the right row. */
  playingId: string | null;
}

export const usePlayback = create<PlaybackState>()(() => ({ playingId: null }));

export interface SpeakRequest {
  id: string;
  text: string;
  language: LanguageCode;
  rate?: number;
}

/** Bumped by every speak/stop, so a gateway answer that lands after the person moved on is dropped. */
let generation = 0;

function finishFor(id: string): () => void {
  return () => {
    if (usePlayback.getState().playingId === id) usePlayback.setState({ playingId: null });
  };
}

function speakWithDevice(request: SpeakRequest, rate: number): void {
  const finish = finishFor(request.id);
  Speech.speak(request.text, {
    language: speechLocale(request.language),
    rate,
    voice: useSettings.getState().voices[request.language],
    onDone: finish,
    onStopped: finish,
    onError: (error) => {
      finish();
      logWarn('Text-to-speech failed', error);
    },
  });
}

async function speakWithGateway(request: SpeakRequest, rate: number, turn: number): Promise<void> {
  try {
    // History off: the spoken text is not kept on the phone, so neither is its audio.
    const cache = useSettings.getState().saveHistory;
    const speech = await gatewaySpeechFile({ text: request.text, language: request.language }, { cache });
    if (turn !== generation) {
      if (speech.transient) speech.file.delete();
      return;
    }
    playSpeechFile(speech, rate, finishFor(request.id));
  } catch (error) {
    if (turn !== generation) return;
    logWarn('Gateway text-to-speech failed; using the device voice', error);
    speakWithDevice(request, rate);
  }
}

export function speak(request: SpeakRequest): void {
  const rate = request.rate ?? useSettings.getState().speechRate;
  Speech.stop();
  stopGatewayAudio();
  generation += 1;
  usePlayback.setState({ playingId: request.id });
  if (getTranslationService().mode === 'http') void speakWithGateway(request, rate, generation);
  else speakWithDevice(request, rate);
}

export function stopSpeaking(): void {
  generation += 1;
  Speech.stop();
  stopGatewayAudio();
  usePlayback.setState({ playingId: null });
}

/** Deletes the stored gateway speech audio (Erase all, Clear history). Demo mode never stores any. */
export function clearSpeechCache(): void {
  stopSpeaking();
  if (getTranslationService().mode === 'http') deleteSpeechCache();
}

/** Tap to play, tap again to stop. */
export function toggleSpeak(request: SpeakRequest): void {
  if (usePlayback.getState().playingId === request.id) {
    stopSpeaking();
    return;
  }
  speak(request);
}

export function useIsPlaying(id: string): boolean {
  return usePlayback((state) => state.playingId === id);
}

/**
 * Installed OS voices for a language, best regional match first. Stays on OS voices in every mode: the chosen
 * identifier is an expo-speech voice, used by the device fallback; gateway speech uses the language's default voice.
 */
export async function voicesFor(language: LanguageCode): Promise<Speech.Voice[]> {
  const locale = speechLocale(language).toLowerCase();
  const base = locale.split('-')[0] ?? locale;
  const voices = await Speech.getAvailableVoicesAsync();
  const normalized = (voice: Speech.Voice) => voice.language.toLowerCase().replace('_', '-');
  return voices
    .filter((voice) => normalized(voice).split('-')[0] === base)
    .sort((a, b) => Number(normalized(b) === locale) - Number(normalized(a) === locale) || a.name.localeCompare(b.name));
}
