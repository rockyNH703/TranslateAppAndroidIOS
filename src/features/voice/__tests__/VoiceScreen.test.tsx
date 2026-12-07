import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createQueryClient } from '@/lib/queryClient';
import { createMockTranslationService } from '@/services/api/mockTranslationService';
import { setTranslationService } from '@/services/api/translationService';
import { useDraft } from '@/store/draft';
import { useHistory } from '@/store/history';
import { defaultSettings, useSettings } from '@/store/settings';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { VoiceScreen } from '../VoiceScreen';

// Stand-ins for two shared Jest setup gaps (see test-stubs.ts).
jest.mock('@/components/icons', () => jest.requireActual<typeof import('../test-stubs')>('../test-stubs').iconsStub());
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('../test-stubs')>('../test-stubs').reanimatedStub(),
);

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
    dismissTo: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  // In-app microphone taps open the screen with listen=1 (see the link test for the other case).
  useLocalSearchParams: jest.fn(() => ({ listen: '1' })),
}));

interface RecognitionMock {
  __emit: (name: string, event: unknown) => void;
  ExpoSpeechRecognitionModule: Record<'start' | 'stop' | 'abort' | 'isRecognitionAvailable' | 'requestPermissionsAsync', jest.Mock>;
}

const recognition = jest.requireMock<RecognitionMock>('expo-speech-recognition');
const recognizer = recognition.ExpoSpeechRecognitionModule;
const { router } = jest.requireMock<{ router: Record<string, jest.Mock> }>('expo-router');

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

/** The app's client, minus garbage-collection timers (they would keep Jest running after the tests). */
function createTestQueryClient(): QueryClient {
  const client = createQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({ ...defaults, queries: { ...defaults.queries, gcTime: Infinity } });
  return client;
}

function renderVoice() {
  const client = createTestQueryClient();
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <VoiceScreen />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
}

/** Recognizer events arrive outside React; wrap them so state updates flush. */
async function emit(...events: [string, unknown][]) {
  await act(async () => {
    for (const [name, event] of events) recognition.__emit(name, event);
  });
}

const final = (transcript: string): [string, unknown] => [
  'result',
  { isFinal: true, results: [{ transcript, confidence: 0.9 }] },
];

async function heard(transcript: string) {
  await waitFor(() => expect(recognizer.start).toHaveBeenCalled());
  await emit(['start', {}]);
  await emit(final(transcript), ['end', {}]);
}

describe('VoiceScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setTranslationService(createMockTranslationService(0));
    useSettings.setState({ ...defaultSettings('en'), hasOnboarded: true, source: 'en', target: 'pt-PT', myLanguages: ['en'] });
    useHistory.setState({ entries: [] });
    useDraft.setState({ text: '' });
  });

  it('starts listening as soon as it opens and stops cleanly when it closes', async () => {
    const { unmount } = await renderVoice();

    await waitFor(() =>
      expect(recognizer.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'en-US', interimResults: true })),
    );
    await emit(['start', {}]);
    expect(screen.getByText('Listening')).toBeOnTheScreen();
    expect(screen.getByText('Pause to translate, tap to stop')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Stop listening' })).toBeSelected();

    await unmount();
    expect(recognizer.abort).toHaveBeenCalled();
    expect(Speech.stop).toHaveBeenCalled();
  });

  it('waits for a tap when a link opened it, so a link cannot turn the microphone on', async () => {
    const params = jest.requireMock<{ useLocalSearchParams: jest.Mock }>('expo-router').useLocalSearchParams;
    params.mockImplementation(() => ({}));
    try {
      await renderVoice();

      await act(async () => {});
      expect(recognizer.start).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByRole('button', { name: 'Speak English' }));
      await waitFor(() => expect(recognizer.start).toHaveBeenCalled());
    } finally {
      params.mockImplementation(() => ({ listen: '1' }));
    }
  });

  it('translates the final phrase into the target language and keeps it in history', async () => {
    await renderVoice();
    await waitFor(() => expect(recognizer.start).toHaveBeenCalled());
    await emit(['start', {}]);
    await emit(['result', { isFinal: false, results: [{ transcript: 'The bill', confidence: 0.4 }] }]);
    expect(screen.getAllByText('The bill').length).toBeGreaterThan(0);

    await emit(final('The bill, please'), ['end', {}]);

    expect(await screen.findByText('A conta, por favor')).toBeOnTheScreen();
    expect(screen.getByText('The bill, please')).toBeOnTheScreen();
    expect(screen.getByText('Demo')).toBeOnTheScreen();
    await waitFor(() => expect(useHistory.getState().entries).toHaveLength(1));
    expect(useHistory.getState().entries[0]).toMatchObject({
      kind: 'voice',
      source: 'en',
      target: 'pt-PT',
      sourceText: 'The bill, please',
      translatedText: 'A conta, por favor',
      isDemo: true,
    });
  });

  it('hands what was heard to the Translate input when typing instead', async () => {
    await renderVoice();
    await heard('The bill, please');
    expect(await screen.findByText('A conta, por favor')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Type instead' }));

    expect(useDraft.getState().text).toBe('The bill, please');
    expect(router.dismissTo).toHaveBeenCalledWith('/');
  });

  it('offers Open Settings when microphone access was refused for good', async () => {
    recognizer.requestPermissionsAsync.mockResolvedValueOnce({
      granted: false,
      canAskAgain: false,
      status: 'denied',
      expires: 'never',
    });
    (Linking.openSettings as jest.Mock).mockResolvedValue(undefined);
    await renderVoice();

    const openSettings = await screen.findByRole('button', { name: 'Open Settings' });
    expect(screen.getByText('Microphone access is off')).toBeOnTheScreen();
    expect(recognizer.start).not.toHaveBeenCalled();

    await fireEvent.press(openSettings);
    expect(Linking.openSettings).toHaveBeenCalled();
  });

  it('says so when the phone has no speech recognizer, and offers typing', async () => {
    recognizer.isRecognitionAvailable.mockReturnValueOnce(false);
    await renderVoice();

    expect(await screen.findByText('Speech recognition is not available on this phone')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Speak English' })).toBeDisabled();
    expect(recognizer.start).not.toHaveBeenCalled();
    expect(screen.getAllByRole('button', { name: 'Type instead' })).toHaveLength(2);
  });

  it('asks to try again when nothing was heard', async () => {
    await renderVoice();
    await waitFor(() => expect(recognizer.start).toHaveBeenCalledTimes(1));
    await emit(['start', {}]);
    await emit(['error', { error: 'no-speech', message: 'No speech' }], ['end', {}]);

    expect(screen.getByText('Didn’t catch that')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(recognizer.start).toHaveBeenCalledTimes(2));
  });
});
