import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert, type AlertButton } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createMockTranslationService } from '@/services/api/mockTranslationService';
import { setTranslationService } from '@/services/api/translationService';
import { useCredentials } from '@/services/credentials';
import { useHistory, type HistoryEntry } from '@/store/history';
import { useSaved } from '@/store/saved';
import { defaultSettings, SPEECH_RATES, useSettings } from '@/store/settings';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { SettingsScreen } from '../SettingsScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) },
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { name: 'Translate', version: '1.0.0' } } }));
// shortcut: lucide ships .mjs icons the shared Jest transform skips; icons are decorative, so they render nothing.
jest.mock('@/components/icons', () => {
  const Glyph = () => null;
  return new Proxy({}, { get: (_target, key) => (key === '__esModule' ? true : key === 'then' ? undefined : Glyph) });
});
// shortcut: the official Reanimated 4 mock throws while loading under jest-expo; Toggle and Toast need only these.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const passThrough = (value: unknown) => value;
  const fade = { duration: () => fade };
  return {
    __esModule: true,
    default: { View },
    useReducedMotion: () => false,
    useSharedValue: (value: unknown) => ({ get: () => value, set: () => undefined }),
    useAnimatedStyle: () => ({}),
    withTiming: passThrough,
    interpolateColor: () => 'transparent',
    FadeIn: fade,
    FadeOut: fade,
  };
});

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function renderSettings() {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <SettingsScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);

/** Presses a button of the last alert shown. */
function pressAlertButton(text: string): void {
  const buttons = alertSpy.mock.lastCall?.[2] as AlertButton[] | undefined;
  const button = buttons?.find((item) => item.text === text);
  if (!button?.onPress) throw new Error(`The last alert has no "${text}" button`);
  button.onPress();
}

const ENTRY: HistoryEntry = {
  id: 'h1',
  kind: 'text',
  source: 'en',
  target: 'pt-PT',
  sourceText: 'Good morning',
  translatedText: 'Bom dia',
  isDemo: true,
  createdAt: 1,
  updatedAt: 1,
};

describe('SettingsScreen', () => {
  beforeEach(() => {
    useSettings.setState({ ...defaultSettings('en'), hasOnboarded: true, target: 'pt-PT' });
  });

  afterEach(() => {
    jest.clearAllMocks();
    setTranslationService(null);
    useSettings.setState(defaultSettings('en'));
    useHistory.setState({ entries: [] });
    useSaved.setState({ phrases: [], phrasebooks: [] });
    useCredentials.setState({ status: 'ready', token: null, expiresAt: null });
  });

  it('updates preferences from the switches', async () => {
    await renderSettings();
    await fireEvent.press(screen.getByRole('switch', { name: 'Show pronunciation' }));
    await fireEvent.press(screen.getByRole('switch', { name: 'Save history' }));
    await fireEvent.press(screen.getByRole('switch', { name: 'Keep speech on this phone' }));
    expect(useSettings.getState()).toMatchObject({ showPronunciation: false, saveHistory: false, onDeviceSpeech: true });
  });

  it('offers only the options the translation service supports', async () => {
    await renderSettings();
    expect(screen.queryByRole('switch', { name: 'Formal by default' })).not.toBeOnTheScreen();

    setTranslationService({
      ...createMockTranslationService(),
      capabilities: { formality: true, pronunciation: false, alternatives: false, detection: false },
    });
    await screen.unmount();
    await renderSettings();
    expect(screen.queryByRole('switch', { name: 'Show pronunciation' })).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('switch', { name: 'Formal by default' }));
    expect(useSettings.getState().formal).toBe(true);
  });

  it('switches the theme from the appearance control', async () => {
    await renderSettings();
    await fireEvent.press(screen.getByRole('tab', { name: 'Dark' }));
    expect(useSettings.getState().theme).toBe('dark');
  });

  it('opens the language list for the target side', async () => {
    await renderSettings();
    await fireEvent.press(screen.getByRole('button', { name: 'Languages, detect language to Portuguese (Portugal)' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/choose-language', params: { side: 'target' } });
  });

  it('sets the reading speed from the alert', async () => {
    await renderSettings();
    await fireEvent.press(screen.getByRole('button', { name: 'Reading speed, Normal' }));
    pressAlertButton('Fast');
    expect(useSettings.getState().speechRate).toBe(SPEECH_RATES.fast);
  });

  it('lists the voices for the target language and keeps the choice', async () => {
    await renderSettings();
    await fireEvent.press(screen.getByRole('button', { name: 'Voice for Portuguese, System default' }));
    expect(screen.getByRole('radio', { name: 'System default' })).toBeChecked();
    await fireEvent.press(await screen.findByRole('radio', { name: 'Joana, pt-PT' }));
    expect(useSettings.getState().voices['pt-PT']).toBe('pt-PT-voice');
    expect(screen.getByRole('button', { name: 'Voice for Portuguese, Joana' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Joana, pt-PT' })).not.toBeOnTheScreen();
  });

  it('clears history only after confirmation', async () => {
    useHistory.setState({ entries: [ENTRY] });
    await renderSettings();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear history' }));
    expect(useHistory.getState().entries).toHaveLength(1);
    pressAlertButton('Clear history');
    expect(useHistory.getState().entries).toEqual([]);
  });

  it('disables clearing an empty history', async () => {
    await renderSettings();
    expect(screen.getByRole('button', { name: 'Clear history' })).toBeDisabled();
  });

  it('erases all data and returns to onboarding', async () => {
    useSettings.setState({ theme: 'dark' });
    useHistory.setState({ entries: [ENTRY] });
    useSaved.getState().toggle({ source: 'en', target: 'pt-PT', sourceText: 'Good morning', translatedText: 'Bom dia' });
    useCredentials.setState({ status: 'ready', token: 'session-token', expiresAt: null });
    await renderSettings();

    await fireEvent.press(screen.getByRole('button', { name: 'Erase all data' }));
    pressAlertButton('Erase everything');

    await waitFor(() => expect(useSettings.getState().hasOnboarded).toBe(false));
    expect(useSettings.getState().theme).toBe('system');
    expect(useHistory.getState().entries).toEqual([]);
    expect(useSaved.getState().phrases).toEqual([]);
    expect(useCredentials.getState().token).toBeNull();
  });

  it('shows the demo service and opens the translation service screen', async () => {
    await renderSettings();
    expect(screen.getByText('Demo data')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: /^Translation service/ }));
    expect(router.push).toHaveBeenCalledWith('/connection');
  });

  it('shows when the translation service is connected', async () => {
    setTranslationService({ ...createMockTranslationService(), mode: 'http' });
    await renderSettings();
    expect(screen.getByRole('button', { name: 'Translation service, Connected' })).toBeOnTheScreen();
  });

  it('shows the app version', async () => {
    await renderSettings();
    expect(screen.getByText('Translate 1.0.0')).toBeOnTheScreen();
  });
});
