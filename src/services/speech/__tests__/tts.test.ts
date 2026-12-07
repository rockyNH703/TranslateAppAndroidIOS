import * as Speech from 'expo-speech';

import { defaultSettings, useSettings } from '@/store/settings';

import { speak, stopSpeaking, toggleSpeak, usePlayback, voicesFor } from '../tts';

const speakMock = Speech.speak as jest.Mock;

describe('text-to-speech', () => {
  beforeEach(() => {
    speakMock.mockClear();
    useSettings.setState({ ...defaultSettings('en'), speechRate: 0.75, voices: { 'pt-PT': 'pt-PT-voice' } });
    usePlayback.setState({ playingId: null });
  });

  it('speaks with the language locale, the chosen rate and voice', () => {
    speak({ id: 'a', text: 'Bom dia', language: 'pt-PT' });
    expect(usePlayback.getState().playingId).toBe('a');
    expect(speakMock).toHaveBeenCalledWith(
      'Bom dia',
      expect.objectContaining({ language: 'pt-PT', rate: 0.75, voice: 'pt-PT-voice' }),
    );
  });

  it('clears the playing item when speech finishes', () => {
    speak({ id: 'a', text: 'Bom dia', language: 'pt-PT' });
    const options = speakMock.mock.calls[0]?.[1] as { onDone: () => void };
    options.onDone();
    expect(usePlayback.getState().playingId).toBeNull();
  });

  it('toggles off when the same item is tapped again', () => {
    toggleSpeak({ id: 'a', text: 'Hola', language: 'es' });
    toggleSpeak({ id: 'a', text: 'Hola', language: 'es' });
    expect(Speech.stop).toHaveBeenCalled();
    expect(usePlayback.getState().playingId).toBeNull();
    stopSpeaking();
  });

  it('lists installed voices for a language, exact region first', async () => {
    const voices = await voicesFor('pt-PT');
    expect(voices.map((voice) => voice.identifier)).toEqual(['pt-PT-voice', 'pt-BR-voice']);
  });
});
