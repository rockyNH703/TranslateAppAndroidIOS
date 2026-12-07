import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createMockTranslationService } from '@/services/api/mockTranslationService';
import { setTranslationService } from '@/services/api/translationService';
import { useHistory, type HistoryEntry } from '@/store/history';
import { useSaved, type SavedPhrase } from '@/store/saved';
import { defaultSettings, useSettings } from '@/store/settings';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { YouScreen } from '../YouScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) },
}));
// shortcut: lucide ships .mjs icons the shared Jest transform skips; icons are decorative, so they render nothing.
jest.mock('@/components/icons', () => {
  const Glyph = () => null;
  return new Proxy({}, { get: (_target, key) => (key === '__esModule' ? true : key === 'then' ? undefined : Glyph) });
});

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function renderYou() {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <YouScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

function historyEntry(id: string, sourceText: string, time: number): HistoryEntry {
  const base = { kind: 'text', source: 'en', target: 'pt-PT', translatedText: `pt: ${sourceText}`, isDemo: true } as const;
  return { ...base, id, sourceText, createdAt: time, updatedAt: time };
}

function savedPhrase(id: string): SavedPhrase {
  const base = { source: 'en', target: 'pt-PT', createdAt: 1, phrasebookId: null } as const;
  return { ...base, id, key: `en|pt-PT|${id}`, sourceText: id, translatedText: id };
}

describe('YouScreen', () => {
  beforeEach(() => {
    const now = Date.now();
    useSettings.setState({ ...defaultSettings('en'), hasOnboarded: true, myLanguages: ['en', 'pt-PT'], target: 'pt-PT' });
    useHistory.setState({
      entries: [historyEntry('h1', 'Where is the station?', now), historyEntry('h2', 'Thank you', now)],
    });
    useSaved.setState({
      phrases: [savedPhrase('p1'), savedPhrase('p2'), savedPhrase('p3')],
      phrasebooks: [{ id: 'b1', title: 'Lisbon trip', language: 'pt-PT', createdAt: 1 }],
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
    useSettings.setState(defaultSettings('en'));
    useHistory.setState({ entries: [] });
    useSaved.setState({ phrases: [], phrasebooks: [] });
    setTranslationService(null);
  });

  it('shows my languages and this month’s numbers', async () => {
    await renderYou();
    expect(screen.getByText('You speak English · learning Portuguese')).toBeOnTheScreen();
    expect(screen.getByLabelText('6 words this month')).toBeOnTheScreen();
    expect(screen.getByLabelText('1 day streak')).toBeOnTheScreen();
    expect(screen.getByLabelText('3 phrases saved')).toBeOnTheScreen();
  });

  it('explains demo mode and links to the translation service', async () => {
    await renderYou();
    expect(screen.getByText('Demo mode')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Translation service' }));
    expect(router.push).toHaveBeenCalledWith('/connection');
  });

  it('says when the translation service is connected', async () => {
    setTranslationService({ ...createMockTranslationService(), mode: 'http' });
    await renderYou();
    expect(screen.getByText('Connected to your translation service')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Translation service' })).not.toBeOnTheScreen();
  });

  it('counts and opens my languages, phrasebooks, history and settings', async () => {
    await renderYou();
    await fireEvent.press(screen.getByRole('button', { name: 'My languages, 2' }));
    expect(router.push).toHaveBeenCalledWith('/my-languages');
    await fireEvent.press(screen.getByRole('button', { name: 'Phrasebooks, 1' }));
    expect(router.navigate).toHaveBeenCalledWith('/saved');
    await fireEvent.press(screen.getByRole('button', { name: 'History, 2' }));
    expect(router.navigate).toHaveBeenCalledWith('/history');
    const [headerSettings] = screen.getAllByRole('button', { name: 'Settings' });
    await fireEvent.press(headerSettings);
    expect(router.push).toHaveBeenCalledWith('/settings');
  });
});
