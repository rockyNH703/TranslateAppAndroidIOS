import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import * as Speech from 'expo-speech';

import { createMockTranslationService } from '@/services/api/mockTranslationService';
import { setTranslationService } from '@/services/api/translationService';
import { usePlayback } from '@/services/speech/tts';
import { useDraft } from '@/store/draft';
import { useHistory, type HistoryEntry } from '@/store/history';
import { useSaved } from '@/store/saved';
import { defaultSettings, useSettings } from '@/store/settings';

import { renderWithProviders } from '../testUtils';
import { TranslationDetailScreen } from '../TranslationDetailScreen';

// Stand-ins for shared Jest setup gaps (see testStubs.ts).
jest.mock('@/components/icons', () => jest.requireActual<typeof import('../testStubs')>('../testStubs').iconsStub());
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('../testStubs')>('../testStubs').reanimatedStub(),
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));

jest.setTimeout(20_000);

const PHRASE = 'Where is the nearest pharmacy?';
const PHRASE_PT = 'Onde fica a farmácia mais próxima?';
const SETTLE = { timeout: 5000 };

const ENTRY: HistoryEntry = {
  id: 'h1',
  kind: 'text',
  source: 'en',
  target: 'pt-PT',
  sourceText: 'Good morning',
  translatedText: 'Bom dia',
  isDemo: false,
  createdAt: 1,
  updatedAt: 1,
};

beforeEach(() => {
  jest.clearAllMocks();
  setTranslationService(createMockTranslationService(0));
  useSettings.setState({ ...defaultSettings('en'), hasOnboarded: true, source: 'en', target: 'pt-PT' });
  useDraft.setState({ text: '' });
  useHistory.setState({ entries: [] });
  useSaved.setState({ phrases: [], phrasebooks: [] });
  usePlayback.setState({ playingId: null });
});

afterEach(() => {
  setTranslationService(null);
});

describe('TranslationDetailScreen', () => {
  it('shows the current translation with other ways to say it', async () => {
    useDraft.setState({ text: PHRASE });
    await renderWithProviders(<TranslationDetailScreen id="current" />);

    expect(await screen.findByText(PHRASE_PT, {}, SETTLE)).toBeOnTheScreen();
    expect(screen.getByText('English')).toBeOnTheScreen();
    expect(screen.getByLabelText('Demo result, not a real translation')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Other ways to say it' })).toBeOnTheScreen();
    expect(screen.getByText('Onde é a farmácia mais perto?')).toBeOnTheScreen();
    expect(screen.getByText('Há alguma farmácia aqui perto?')).toBeOnTheScreen();
  });

  it('reads the translation aloud at the chosen speed', async () => {
    useDraft.setState({ text: PHRASE });
    await renderWithProviders(<TranslationDetailScreen id="current" />);
    await screen.findByText(PHRASE_PT, {}, SETTLE);

    await fireEvent.press(screen.getByRole('button', { name: 'Speech speed 1×' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Listen' }));

    expect(Speech.speak).toHaveBeenCalledWith(PHRASE_PT, expect.objectContaining({ language: 'pt-PT', rate: 0.75 }));
    expect(screen.getByRole('button', { name: 'Stop' })).toBeOnTheScreen();
  });

  it('saves a history entry from its detail', async () => {
    useHistory.setState({ entries: [ENTRY] });
    await renderWithProviders(<TranslationDetailScreen id="h1" />);

    expect(screen.getByText('Bom dia')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Demo result, not a real translation')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Save translation' }));

    expect(useSaved.getState().phrases).toEqual([
      expect.objectContaining({ source: 'en', target: 'pt-PT', sourceText: 'Good morning', translatedText: 'Bom dia' }),
    ]);
  });

  it('shows a conversation as a transcript', async () => {
    useHistory.setState({
      entries: [
        {
          ...ENTRY,
          kind: 'conversation',
          turns: [
            { id: 't1', speaker: 'me', source: 'en', target: 'pt-PT', sourceText: 'Good morning', translatedText: 'Bom dia', createdAt: 1 },
            { id: 't2', speaker: 'them', source: 'pt-PT', target: 'en', sourceText: 'Olá', translatedText: 'Hello', createdAt: 2 },
          ],
        },
      ],
    });
    await renderWithProviders(<TranslationDetailScreen id="h1" />);

    expect(screen.getByRole('header', { name: 'Conversation' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Them: Olá. Translation: Hello')).toBeOnTheScreen();
  });

  it('names an undetected source plainly and cannot read it aloud', async () => {
    useHistory.setState({ entries: [{ ...ENTRY, source: 'auto' }] });
    await renderWithProviders(<TranslationDetailScreen id="h1" />);

    expect(screen.getByText('Detected language')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Listen to the original' })).toBeDisabled();
  });

  it('explains when the translation no longer exists', async () => {
    await renderWithProviders(<TranslationDetailScreen id="missing" />);
    expect(screen.getByRole('header', { name: 'Translation not found' })).toBeOnTheScreen();
  });

  it('explains when there is nothing to translate yet', async () => {
    await renderWithProviders(<TranslationDetailScreen id="current" />);
    expect(screen.getByRole('header', { name: 'Nothing to translate yet' })).toBeOnTheScreen();
  });
});
