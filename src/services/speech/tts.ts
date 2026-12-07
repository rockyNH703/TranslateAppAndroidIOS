import * as Speech from 'expo-speech';
import { create } from 'zustand';

import { speechLocale } from '@/features/languages/catalog';
import type { LanguageCode } from '@/services/api/types';
import { useSettings } from '@/store/settings';
import { logWarn } from '@/utils/log';

/** Text-to-speech through the OS voices (expo-speech): real, offline-capable, no extra download. */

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

export function speak(request: SpeakRequest): void {
  const { speechRate, voices } = useSettings.getState();
  Speech.stop();
  usePlayback.setState({ playingId: request.id });
  const finish = () => {
    if (usePlayback.getState().playingId === request.id) usePlayback.setState({ playingId: null });
  };
  Speech.speak(request.text, {
    language: speechLocale(request.language),
    rate: request.rate ?? speechRate,
    voice: voices[request.language],
    onDone: finish,
    onStopped: finish,
    onError: (error) => {
      finish();
      logWarn('Text-to-speech failed', error);
    },
  });
}

export function stopSpeaking(): void {
  Speech.stop();
  usePlayback.setState({ playingId: null });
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

/** Installed OS voices for a language, best regional match first. */
export async function voicesFor(language: LanguageCode): Promise<Speech.Voice[]> {
  const locale = speechLocale(language).toLowerCase();
  const base = locale.split('-')[0] ?? locale;
  const voices = await Speech.getAvailableVoicesAsync();
  const normalized = (voice: Speech.Voice) => voice.language.toLowerCase().replace('_', '-');
  return voices
    .filter((voice) => normalized(voice).split('-')[0] === base)
    .sort((a, b) => Number(normalized(b) === locale) - Number(normalized(a) === locale) || a.name.localeCompare(b.name));
}
