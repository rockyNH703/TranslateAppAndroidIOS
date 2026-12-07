import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { defaultSettings, useSettings } from '@/store/settings';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { LanguagesSetupScreen, type LanguagesSetupMode } from '../LanguagesSetupScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) },
}));
// shortcut: lucide ships .mjs icons the shared Jest transform skips; icons are decorative, so they render nothing.
jest.mock('@/components/icons', () => {
  const Glyph = () => null;
  return new Proxy({}, { get: (_target, key) => (key === '__esModule' ? true : key === 'then' ? undefined : Glyph) });
});

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

function renderSetup(mode: LanguagesSetupMode) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ThemeProvider>
        <LanguagesSetupScreen mode={mode} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('LanguagesSetupScreen in onboarding', () => {
  beforeEach(() => {
    useSettings.setState(defaultSettings('en'));
  });
  afterEach(() => {
    jest.clearAllMocks();
    useSettings.setState(defaultSettings('en'));
  });

  it('starts from the device language and waits for a learning language', async () => {
    await renderSetup('onboarding');
    expect(screen.getByRole('progressbar', { name: 'Setup progress' })).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'English, main language' })).toBeChecked();
    // A language chosen as spoken is not offered again as a learning language.
    expect(screen.getAllByRole('checkbox', { name: /^English/ })).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Continue with 1 language' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Portuguese (Portugal)' }));
    const next = screen.getByRole('button', { name: 'Continue with 2 languages' });
    expect(next).toBeEnabled();

    await fireEvent.press(next);
    expect(useSettings.getState()).toMatchObject({
      hasOnboarded: true,
      source: 'en',
      target: 'pt-PT',
      myLanguages: ['en', 'pt-PT'],
    });
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('finds another spoken language through search and makes it the main one', async () => {
    await renderSetup('onboarding');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'English, main language' }));
    expect(screen.getByRole('button', { name: 'Continue with 0 languages' })).toBeDisabled();

    const [moreSpoken] = screen.getAllByRole('button', { name: 'More languages' });
    await fireEvent.press(moreSpoken);
    expect(moreSpoken).toBeExpanded();
    await fireEvent.changeText(screen.getByPlaceholderText('Search languages'), 'swed');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Swedish' }));
    expect(screen.getByRole('checkbox', { name: 'Swedish, main language' })).toBeChecked();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Japanese' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue with 2 languages' }));
    expect(useSettings.getState()).toMatchObject({ source: 'sv', target: 'ja', myLanguages: ['sv', 'ja'] });
  });
});

describe('LanguagesSetupScreen as the My languages editor', () => {
  beforeEach(() => {
    useSettings.setState({
      ...defaultSettings('en'),
      hasOnboarded: true,
      myLanguages: ['en', 'pt-PT', 'ja'],
      target: 'pt-PT',
    });
  });
  afterEach(() => {
    jest.clearAllMocks();
    useSettings.setState(defaultSettings('en'));
  });

  it('starts from my languages and saves the changes', async () => {
    await renderSetup('edit');
    expect(screen.getByRole('header', { name: 'My languages' })).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).not.toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: 'English, main language' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Portuguese (Portugal)' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Japanese' })).toBeChecked();

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Japanese' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'French' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));

    expect(useSettings.getState()).toMatchObject({ hasOnboarded: true, myLanguages: ['en', 'pt-PT', 'fr'] });
    expect(router.back).toHaveBeenCalled();
  });
});
