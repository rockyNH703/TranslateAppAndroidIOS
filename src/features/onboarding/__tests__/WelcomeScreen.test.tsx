import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LANGUAGES } from '@/features/languages/catalog';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { WelcomeScreen } from '../WelcomeScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) },
}));
// shortcut: lucide ships .mjs icons the shared Jest transform skips; icons are decorative, so they render nothing.
jest.mock('@/components/icons', () => {
  const Glyph = () => null;
  return new Proxy({}, { get: (_target, key) => (key === '__esModule' ? true : key === 'then' ? undefined : Glyph) });
});

const METRICS = { frame: { x: 0, y: 0, width: 320, height: 568 }, insets: { top: 20, left: 0, right: 0, bottom: 0 } };

function renderWelcome() {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <WelcomeScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('WelcomeScreen', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('introduces the app and starts onboarding', async () => {
    await renderWelcome();
    expect(screen.getByRole('header')).toHaveTextContent('Every word, understood.');
    expect(screen.getByText(`Type, speak or hold a conversation in ${LANGUAGES.length} languages.`)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Get started' }));
    expect(router.push).toHaveBeenCalledWith('/onboarding/languages');
  });

  it('keeps the decorative greetings away from screen readers and describes the example card', async () => {
    await renderWelcome();
    expect(screen.queryByText('Bom dia')).not.toBeOnTheScreen();
    expect(screen.getByText('Bom dia', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: 'Example translation: good morning in French is bonjour' })).toBeOnTheScreen();
  });
});
