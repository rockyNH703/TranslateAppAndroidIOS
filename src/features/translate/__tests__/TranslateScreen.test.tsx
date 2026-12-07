import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { AccessibilityInfo } from 'react-native';

import { ApiError } from '@/services/api/errors';
import { createMockTranslationService } from '@/services/api/mockTranslationService';
import { setTranslationService } from '@/services/api/translationService';
import type { TranslationService } from '@/services/api/types';
import { usePlayback } from '@/services/speech/tts';
import { useDraft } from '@/store/draft';
import { useHistory, type HistoryEntry } from '@/store/history';
import { useSaved } from '@/store/saved';
import { defaultSettings, useSettings } from '@/store/settings';
import { limits } from '@/theme/tokens';

import { renderWithProviders } from '../testUtils';
import { TranslateScreen } from '../TranslateScreen';

// Stand-ins for shared Jest setup gaps (see testStubs.ts). The real expo-router also pulls in an ESM-only dependency
// Jest does not transform, so only `router` is provided.
jest.mock('@/components/icons', () => jest.requireActual<typeof import('../testStubs')>('../testStubs').iconsStub());
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('../testStubs')>('../testStubs').reanimatedStub(),
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));

// Real timers: each translation waits out the 450 ms debounce, so allow for loaded machines.
jest.setTimeout(20_000);

const PHRASE = 'Where is the nearest pharmacy?';
const PHRASE_PT = 'Onde fica a farmácia mais próxima?';
const SETTLE = { timeout: 5000 };

function historyEntry(overrides: Partial<HistoryEntry>): HistoryEntry {
  return {
    id: 'h1',
    kind: 'text',
    source: 'en',
    target: 'es',
    sourceText: 'Good morning',
    translatedText: 'Buenos días',
    isDemo: true,
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

async function renderAndTranslate(text = PHRASE, expected = PHRASE_PT) {
  await renderWithProviders(<TranslateScreen />);
  await fireEvent.changeText(screen.getByLabelText('Text to translate'), text);
  expect(await screen.findByText(expected, {}, SETTLE)).toBeOnTheScreen();
}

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

describe('TranslateScreen', () => {
  it('offers shortcuts and sample phrases while the input is empty', async () => {
    await renderWithProviders(<TranslateScreen />);

    expect(screen.getByRole('header', { name: 'Translate' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Voice' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/voice', params: { listen: '1' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Conversation' }));
    expect(router.push).toHaveBeenCalledWith('/conversation');
    await fireEvent.press(screen.getByRole('button', { name: 'Phrasebooks' }));
    expect(router.navigate).toHaveBeenCalledWith('/saved');

    await fireEvent.press(screen.getByRole('button', { name: 'Sample phrase: The bill, please' }));
    expect(useDraft.getState().text).toBe('The bill, please');
    expect(await screen.findByText('A conta, por favor', {}, SETTLE)).toBeOnTheScreen();
  });

  it('lists recent translations and loads one back into the input', async () => {
    useHistory.setState({ entries: [historyEntry({})] });
    await renderWithProviders(<TranslateScreen />);

    expect(screen.getByRole('header', { name: 'Recent' })).toBeOnTheScreen();
    expect(screen.queryByText('Try a sample phrase')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'English to Spanish: Good morning, Buenos días' }));

    expect(useDraft.getState().text).toBe('Good morning');
    expect(useSettings.getState()).toMatchObject({ source: 'en', target: 'es' });
    expect(await screen.findByText('Buenos días', {}, SETTLE)).toBeOnTheScreen();
  });

  it('translates typed text and labels the demo result honestly', async () => {
    await renderAndTranslate();

    expect(screen.getByLabelText('Demo result, not a real translation')).toBeOnTheScreen();
    expect(screen.getByText('ON-deh FEE-ka a far-MA-sya mysh PRO-see-ma')).toBeOnTheScreen();
    expect(screen.getByText('30 / 5,000')).toBeOnTheScreen();
    // Neither adapter honours formality, so the chip is not offered.
    expect(screen.queryByRole('button', { name: /^Tone/ })).not.toBeOnTheScreen();
  });

  it('clears the input and returns to the shortcuts', async () => {
    await renderAndTranslate();

    await fireEvent.press(screen.getByRole('button', { name: 'Clear text' }));

    expect(useDraft.getState().text).toBe('');
    expect(screen.queryByText(PHRASE_PT)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Voice' })).toBeOnTheScreen();
  });

  it('copies the translation, confirms it and keeps the pair in history', async () => {
    await renderAndTranslate();

    await fireEvent.press(screen.getByRole('button', { name: 'Copy translation' }));

    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(PHRASE_PT);
    await waitFor(() => expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Copied'));
    expect(useHistory.getState().entries[0]).toMatchObject({
      kind: 'text',
      source: 'en',
      target: 'pt-PT',
      sourceText: PHRASE,
      translatedText: PHRASE_PT,
      isDemo: true,
    });
  });

  it('saves the translation and removes it again', async () => {
    await renderAndTranslate();

    await fireEvent.press(screen.getByRole('button', { name: 'Save translation' }));
    expect(useSaved.getState().phrases).toEqual([
      expect.objectContaining({ source: 'en', target: 'pt-PT', sourceText: PHRASE, translatedText: PHRASE_PT }),
    ]);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Saved');

    await fireEvent.press(screen.getByRole('button', { name: 'Remove from saved' }));
    expect(useSaved.getState().phrases).toHaveLength(0);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Removed from saved');
  });

  it('swaps the languages and moves the translation into the input', async () => {
    await renderAndTranslate();

    await fireEvent.press(screen.getByRole('button', { name: 'Swap languages' }));

    expect(useSettings.getState()).toMatchObject({ source: 'pt-PT', target: 'en' });
    expect(useDraft.getState().text).toBe(PHRASE_PT);
    expect(await screen.findByText(PHRASE, {}, SETTLE)).toBeOnTheScreen();
  });

  it('keeps swap disabled until the source language has been detected', async () => {
    useSettings.setState({ source: 'auto' });
    await renderWithProviders(<TranslateScreen />);
    expect(screen.getByRole('button', { name: 'Swap languages' })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Text to translate'), PHRASE);
    expect(await screen.findByText(PHRASE_PT, {}, SETTLE)).toBeOnTheScreen();

    expect(screen.getByRole('button', { name: 'Swap languages' })).toBeEnabled();
    expect(screen.getByLabelText('English, detected automatically')).toBeOnTheScreen();
  });

  it('opens the details and the language picker', async () => {
    await renderAndTranslate();

    await fireEvent.press(screen.getByRole('button', { name: 'Details' }));
    expect(router.push).toHaveBeenCalledWith('/translation/current');
    expect(useHistory.getState().entries).toHaveLength(1);

    await fireEvent.press(screen.getByRole('button', { name: 'Translate to Portuguese (Portugal)' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/choose-language', params: { side: 'target' } });
  });

  it('shows the service error with calm copy', async () => {
    const unsupported: TranslationService = {
      mode: 'http',
      capabilities: { formality: false, pronunciation: false, alternatives: false, detection: false },
      translate: async () => {
        throw new ApiError('unsupported_language', 'Language pair not supported');
      },
      detectLanguage: async () => ({ language: 'en', confidence: 1 }),
      listLanguages: async () => null,
    };
    setTranslationService(unsupported);

    await renderAndTranslate('Hello', 'Language not available yet');
    expect(screen.getByText(/does not support this language pair/)).toBeOnTheScreen();
    // A pair the service refuses will not change by retrying, so no retry is offered.
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeOnTheScreen();
  });

  it('marks the character limit and announces it', async () => {
    useDraft.setState({ text: 'a'.repeat(limits.maxInputChars) });
    await renderWithProviders(<TranslateScreen />);

    expect(screen.getByText('5,000 / 5,000')).toBeOnTheScreen();
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Limit reached: 5,000 characters');
    expect(await screen.findByText(/^\[PT\] a+$/, {}, SETTLE)).toBeOnTheScreen();
  });

  it('never shows the translation of cleared text while the next one loads', async () => {
    jest.useFakeTimers();
    try {
      setTranslationService(createMockTranslationService(300));
      await renderAndTranslate();
      await fireEvent.press(screen.getByRole('button', { name: 'Clear text' }));
      await act(async () => {
        jest.advanceTimersByTime(limits.translateDebounceMs);
      });

      await fireEvent.changeText(screen.getByLabelText('Text to translate'), 'Good morning');
      // Step through the debounce and the 300 ms request: the old text's translation must not reappear.
      for (let elapsed = 0; elapsed < 2000 && !screen.queryByText('Bom dia'); elapsed += 50) {
        expect(screen.queryByText(PHRASE_PT)).not.toBeOnTheScreen();
        await act(async () => {
          jest.advanceTimersByTime(50);
        });
      }
      expect(screen.getByText('Bom dia')).toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps a settled translation in history once the text stops changing', async () => {
    jest.useFakeTimers();
    try {
      await renderAndTranslate('Good morning', 'Bom dia');
      expect(useHistory.getState().entries).toHaveLength(0);

      await act(async () => {
        jest.advanceTimersByTime(limits.historyCommitIdleMs);
      });

      expect(useHistory.getState().entries).toEqual([
        expect.objectContaining({ sourceText: 'Good morning', translatedText: 'Bom dia', target: 'pt-PT' }),
      ]);
    } finally {
      jest.useRealTimers();
    }
  });
});
