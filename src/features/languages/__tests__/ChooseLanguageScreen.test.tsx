import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';

import ChooseLanguageRoute from '@/app/choose-language';
import { renderWithProviders } from '@/features/translate/testUtils';
import { createMockTranslationService } from '@/services/api/mockTranslationService';
import { setTranslationService } from '@/services/api/translationService';
import type { Language } from '@/services/api/types';
import { defaultSettings, useSettings } from '@/store/settings';

import { LANGUAGES } from '../catalog';
import { ChooseLanguageScreen } from '../ChooseLanguageScreen';

// Stand-ins for shared Jest setup gaps (see src/features/translate/testStubs.ts).
jest.mock('@/components/icons', () =>
  jest.requireActual<typeof import('@/features/translate/testStubs')>('@/features/translate/testStubs').iconsStub(),
);
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('@/features/translate/testStubs')>('@/features/translate/testStubs').reanimatedStub(),
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: jest.fn(() => ({})),
}));

jest.setTimeout(20_000);

const searchLabel = `Search ${LANGUAGES.length} languages`;

beforeEach(() => {
  jest.clearAllMocks();
  setTranslationService(createMockTranslationService(0));
  useSettings.setState({
    ...defaultSettings('en'),
    hasOnboarded: true,
    source: 'en',
    target: 'pt-PT',
    recentLanguages: ['pt-PT', 'ja', 'xx'],
  });
});

afterEach(() => {
  setTranslationService(null);
});

describe('ChooseLanguageScreen', () => {
  it('groups recent and popular languages and marks the current one', async () => {
    await renderWithProviders(<ChooseLanguageScreen initialSide="target" />);

    expect(screen.getByRole('header', { name: 'Recent' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Popular' })).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Portuguese (Portugal), Português' })[0]).toBeSelected();
    expect(screen.getAllByRole('button', { name: 'Japanese, 日本語' })[0]).not.toBeSelected();
    // Unknown codes in the recents are skipped; detection is a source-side option only.
    expect(screen.queryByText('xx')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Detect language' })).not.toBeOnTheScreen();
  });

  it('searches without caring about accents and says when nothing matches', async () => {
    await renderWithProviders(<ChooseLanguageScreen initialSide="target" />);

    await fireEvent.changeText(screen.getByLabelText(searchLabel), 'espanol');
    expect(screen.getByRole('button', { name: 'Spanish, Español' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Japanese, 日本語' })).not.toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText(searchLabel), 'zzzz');
    expect(screen.getByRole('header', { name: 'No languages found' })).toBeOnTheScreen();
  });

  it('sets the chosen target language and closes', async () => {
    await renderWithProviders(<ChooseLanguageScreen initialSide="target" />);

    await fireEvent.changeText(screen.getByLabelText(searchLabel), 'japan');
    await fireEvent.press(screen.getByRole('button', { name: 'Japanese, 日本語' }));

    expect(useSettings.getState().target).toBe('ja');
    expect(router.back).toHaveBeenCalled();
  });

  it('offers detection on the source side', async () => {
    await renderWithProviders(<ChooseLanguageScreen initialSide="source" />);

    await fireEvent.press(screen.getByRole('button', { name: 'Detect language' }));

    expect(useSettings.getState().source).toBe('auto');
    expect(router.back).toHaveBeenCalled();
  });

  it('switches between the source and target side', async () => {
    await renderWithProviders(<ChooseLanguageScreen initialSide="target" />);

    await fireEvent.press(screen.getByRole('tab', { name: 'From, English' }));

    expect(screen.getByRole('tab', { name: 'From, English' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'Detect language' })).toBeOnTheScreen();
  });

  it('only lists the languages a connected service supports', async () => {
    const supported: Language[] = [
      { code: 'en', name: 'English', nativeName: 'English', popular: true },
      { code: 'ja', name: 'Japanese', nativeName: '日本語', popular: true },
      { code: 'pt-BR', name: 'Portuguese', nativeName: 'Português', variant: 'Brazil', popular: true },
    ];
    setTranslationService({
      mode: 'http',
      capabilities: { formality: false, pronunciation: false, alternatives: false, detection: false },
      translate: async () => {
        throw new Error('not used');
      },
      detectLanguage: async () => ({ language: 'en', confidence: 1 }),
      listLanguages: async () => supported,
    });
    await renderWithProviders(<ChooseLanguageScreen initialSide="target" />);

    expect(await screen.findByText('Showing the languages your translation service supports.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Search 3 languages')).toBeOnTheScreen();
    // pt-PT is a recent language the service cannot translate, so it is left out.
    expect(screen.queryByRole('button', { name: 'Portuguese (Portugal), Português' })).not.toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: 'Japanese, 日本語' }).length).toBeGreaterThan(0);
  });
});

describe('choose-language route', () => {
  it('opens the side named in the link', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ side: 'source' });
    await renderWithProviders(<ChooseLanguageRoute />);

    expect(screen.getByRole('tab', { name: 'From, English' })).toBeSelected();
  });

  it('falls back to the target side for a missing or unknown side', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ side: 'sideways' });
    await renderWithProviders(<ChooseLanguageRoute />);

    expect(screen.getByRole('tab', { name: 'To, Portuguese' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Detect language' })).not.toBeOnTheScreen();
  });
});
