import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react-native';

import { appConfig } from '@/config/env';
import { LANGUAGES } from '@/features/languages/catalog';
import { renderWithProviders } from '@/features/translate/testUtils';
import { createMockTranslationService } from '@/services/api/mockTranslationService';
import { setTranslationService } from '@/services/api/translationService';
import type { Language, TranslationService } from '@/services/api/types';
import { useCredentials } from '@/services/credentials';

import { ConnectionScreen } from '../ConnectionScreen';

// Stand-ins for shared Jest setup gaps (see src/features/translate/testStubs.ts).
jest.mock('@/components/icons', () =>
  jest.requireActual<typeof import('@/features/translate/testStubs')>('@/features/translate/testStubs').iconsStub(),
);
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('@/features/translate/testStubs')>('@/features/translate/testStubs').reanimatedStub(),
);
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), navigate: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));

// The first screen render is slow under coverage instrumentation (same as ChooseLanguageScreen.test.tsx).
jest.setTimeout(20_000);

const SUPPORTED: Language[] = [
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'pt-BR', name: 'Portuguese', nativeName: 'Português', variant: 'Brazil' },
];

/** A gateway-like adapter whose language list the test controls. */
function gatewayService(
  mode: TranslationService['mode'],
  listLanguages: TranslationService['listLanguages'],
): TranslationService {
  return {
    mode,
    capabilities: { formality: false, pronunciation: false, alternatives: false, detection: false },
    translate: async () => {
      throw new Error('not used');
    },
    detectLanguage: async () => ({ language: 'en', confidence: 1 }),
    listLanguages,
  };
}

function useGateway(url: string | null): void {
  jest.replaceProperty(appConfig, 'apiBaseUrl', url);
}

afterEach(() => {
  jest.restoreAllMocks();
  setTranslationService(null);
  useCredentials.setState({ status: 'ready', token: null, expiresAt: null });
});

describe('ConnectionScreen', () => {
  it('shows demo mode with no session when no gateway is configured', async () => {
    useGateway(null);
    setTranslationService(createMockTranslationService(0));
    await renderWithProviders(<ConnectionScreen />);

    expect(screen.getByRole('header', { name: 'Translation service' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Demo mode' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Service, Not configured in this build')).toBeOnTheScreen();
    expect(screen.getByLabelText('Session, None')).toBeOnTheScreen();
    // The demo adapter has no list of its own, so the bundled catalogue is counted.
    expect(screen.getByLabelText(`Languages, ${LANGUAGES.length}`)).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Supported languages' })).not.toBeOnTheScreen();
  });

  it('shows a configured gateway whose session has not started yet', async () => {
    useGateway('https://gateway.example.com/v1');
    setTranslationService(createMockTranslationService(0));
    await renderWithProviders(<ConnectionScreen />);

    expect(screen.getByRole('header', { name: 'Demo mode' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Service, gateway.example.com')).toBeOnTheScreen();
    expect(screen.getByLabelText('Session, Not started')).toBeOnTheScreen();
  });

  it('shows the configured value as is when it is not a parseable URL', async () => {
    useGateway('gateway.local');
    setTranslationService(createMockTranslationService(0));
    await renderWithProviders(<ConnectionScreen />);

    expect(screen.getByLabelText('Service, gateway.local')).toBeOnTheScreen();
  });

  it('says secure storage is unavailable before anything else about the session', async () => {
    useGateway('https://gateway.example.com');
    useCredentials.setState({ status: 'unavailable', token: null, expiresAt: null });
    setTranslationService(gatewayService('http', async () => SUPPORTED));
    await renderWithProviders(<ConnectionScreen />);

    expect(screen.getByRole('header', { name: 'Connected' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Session, Secure storage unavailable')).toBeOnTheScreen();
    expect(await screen.findByLabelText('Languages, 2')).toBeOnTheScreen();
  });

  it('lists the languages a connected service supports', async () => {
    useGateway('https://gateway.example.com');
    setTranslationService(gatewayService('http', async () => SUPPORTED));
    await renderWithProviders(<ConnectionScreen />);

    expect(screen.getByRole('header', { name: 'Connected' })).toBeOnTheScreen();
    expect(screen.getByText('Translations come from the TranslateApp service.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Session, Active')).toBeOnTheScreen();
    expect(await screen.findByRole('header', { name: 'Supported languages' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Languages, 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Japanese')).toBeOnTheScreen();
    expect(screen.getByLabelText('Portuguese, Brazil')).toBeOnTheScreen();
  });

  it('says it is checking while a connected service loads its languages', async () => {
    useGateway('https://gateway.example.com');
    setTranslationService(gatewayService('http', () => new Promise<Language[] | null>(() => undefined)));
    await renderWithProviders(<ConnectionScreen />);

    expect(screen.getByLabelText('Languages, Checking…')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Supported languages' })).not.toBeOnTheScreen();
  });

  it('hides the supported list when a connected service publishes none', async () => {
    useGateway('https://gateway.example.com');
    setTranslationService(gatewayService('http', async () => null));
    await renderWithProviders(<ConnectionScreen />);

    expect(await screen.findByLabelText(`Languages, ${LANGUAGES.length}`)).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Supported languages' })).not.toBeOnTheScreen();
  });

  it('hides the supported list in demo mode even when the adapter returns one', async () => {
    useGateway(null);
    setTranslationService(gatewayService('mock', async () => SUPPORTED));
    await renderWithProviders(<ConnectionScreen />);

    expect(await screen.findByLabelText('Languages, 2')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Demo mode' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Supported languages' })).not.toBeOnTheScreen();
  });
});
