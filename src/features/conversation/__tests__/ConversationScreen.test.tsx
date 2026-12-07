import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ApiError } from '@/services/api/errors';
import { createMockTranslationService } from '@/services/api/mockTranslationService';
import { setTranslationService } from '@/services/api/translationService';
import { useConversation } from '@/store/conversation';
import { useHistory } from '@/store/history';
import { defaultSettings, useSettings } from '@/store/settings';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { ConversationScreen } from '../ConversationScreen';

// Stand-ins for two shared Jest setup gaps (see features/voice/test-stubs.ts).
jest.mock('@/components/icons', () =>
  jest.requireActual<typeof import('@/features/voice/test-stubs')>('@/features/voice/test-stubs').iconsStub(),
);
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('@/features/voice/test-stubs')>('@/features/voice/test-stubs').reanimatedStub(),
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
}));

interface RecognitionMock {
  __emit: (name: string, event: unknown) => void;
  ExpoSpeechRecognitionModule: Record<'start' | 'stop' | 'abort', jest.Mock>;
}

const recognition = jest.requireMock<RecognitionMock>('expo-speech-recognition');
const recognizer = recognition.ExpoSpeechRecognitionModule;
const { router } = jest.requireMock<{ router: Record<string, jest.Mock> }>('expo-router');

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } };

function renderConversation() {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <ConversationScreen />
      </ThemeProvider>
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

async function say(mic: string, transcript: string) {
  await fireEvent.press(screen.getByRole('button', { name: mic }));
  await waitFor(() => expect(recognizer.start).toHaveBeenCalled());
  await emit(['start', {}]);
  await emit(final(transcript), ['end', {}]);
}

describe('ConversationScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setTranslationService(createMockTranslationService(0));
    useSettings.setState({ ...defaultSettings('en'), hasOnboarded: true, source: 'en', target: 'pt-PT', myLanguages: ['en'] });
    useHistory.setState({ entries: [] });
    useConversation.setState({ me: 'en', them: 'es', turns: [], autoSpeak: true });
  });

  it('turns what I say into a turn, shows its translation to the other person and reads it aloud', async () => {
    await renderConversation();
    expect(screen.getByText('Take turns speaking')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Speak English' }));
    await waitFor(() => expect(recognizer.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'en-US' })));
    await emit(['start', {}]);
    expect(screen.getByRole('button', { name: 'Speak English' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Speak Portuguese (Portugal)' })).toBeDisabled();

    await emit(['result', { isFinal: false, results: [{ transcript: 'The bill', confidence: 0.4 }] }]);
    expect(screen.getByText('The bill')).toBeOnTheScreen();

    await emit(final('The bill, please'), ['end', {}]);

    expect(await screen.findByLabelText('Translation: A conta, por favor')).toBeOnTheScreen();
    expect(screen.getByLabelText('You said: The bill, please')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Shown to the other person, in Portuguese (Portugal): A conta, por favor'),
    ).toBeOnTheScreen();
    expect(useConversation.getState().turns).toEqual([
      expect.objectContaining({ speaker: 'me', sourceText: 'The bill, please', status: 'done', translatedText: 'A conta, por favor' }),
    ]);
    expect(Speech.speak).toHaveBeenCalledWith('A conta, por favor', expect.objectContaining({ language: 'pt-PT' }));
  });

  it('listens in their language when they speak and translates back into mine', async () => {
    await renderConversation();
    await fireEvent.press(screen.getByRole('button', { name: 'Speak Portuguese (Portugal)' }));
    await waitFor(() => expect(recognizer.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'pt-PT' })));
    await emit(['start', {}]);
    await emit(final('A conta, por favor'), ['end', {}]);

    expect(await screen.findByLabelText('Translation: The bill, please')).toBeOnTheScreen();
    expect(screen.getByLabelText('They said: A conta, por favor')).toBeOnTheScreen();
    expect(Speech.speak).toHaveBeenCalledWith('The bill, please', expect.objectContaining({ language: 'en-US' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Their language: Portuguese (Portugal)' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/choose-language', params: { side: 'target' } });
  });

  it('marks a failed translation and translates it again on retry', async () => {
    const service = createMockTranslationService(0);
    const translate = jest.fn(service.translate).mockRejectedValueOnce(new ApiError('network', 'Offline'));
    setTranslationService({ ...service, translate });
    await renderConversation();

    await say('Speak English', 'The bill, please');
    expect(await screen.findByText('Not translated')).toBeOnTheScreen();
    expect(screen.getByText('Check your internet connection and try again.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Retry translation' }));
    expect(await screen.findByLabelText('Translation: A conta, por favor')).toBeOnTheScreen();
    expect(translate).toHaveBeenCalledTimes(2);
  });

  it('keeps the session as one history entry when it closes, then clears it', async () => {
    const { unmount } = await renderConversation();
    await say('Speak English', 'The bill, please');
    expect(await screen.findByLabelText('Translation: A conta, por favor')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Close conversation' }));
    expect(router.back).toHaveBeenCalled();
    // The navigator unmounts the screen after back() (the Android back button does the same): that keeps the session.
    await unmount();

    const entries = useHistory.getState().entries;
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      kind: 'conversation',
      source: 'en',
      target: 'pt-PT',
      sourceText: 'The bill, please',
      translatedText: 'A conta, por favor',
      isDemo: true,
    });
    expect(entries[0]?.turns).toEqual([
      expect.objectContaining({ speaker: 'me', source: 'en', target: 'pt-PT', translatedText: 'A conta, por favor' }),
    ]);
    expect(useConversation.getState().turns).toEqual([]);
  });

  it('records nothing when no turn was translated', async () => {
    const { unmount } = await renderConversation();
    await unmount();
    expect(useHistory.getState().entries).toEqual([]);
  });
});
