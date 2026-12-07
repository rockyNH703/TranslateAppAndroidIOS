import Storage from 'expo-sqlite/kv-store';

import { limits } from '@/theme/tokens';

import { concreteSource, defaultSettings, pushRecent, useSettings } from '../settings';

/** The jest.setup.js mock exposes its backing map. */
const storedData = (Storage as unknown as { __data: Map<string, string> }).__data;

describe('settings store', () => {
  beforeEach(() => useSettings.setState(defaultSettings('en')));

  it('defaults to auto-detect into a different language', () => {
    expect(defaultSettings('en')).toMatchObject({ source: 'auto', target: 'es', hasOnboarded: false, saveHistory: true });
    expect(defaultSettings('fr').target).toBe('en');
  });

  it('flips the pair instead of producing the same language on both sides', () => {
    useSettings.setState({ source: 'en', target: 'es' });
    useSettings.getState().setTarget('en');
    expect(useSettings.getState()).toMatchObject({ source: 'es', target: 'en' });

    useSettings.setState({ source: 'auto', target: 'de' });
    useSettings.getState().setSource('de');
    expect(useSettings.getState()).toMatchObject({ source: 'de', target: 'en' });
  });

  it('swaps a concrete pair, and an auto pair only once a language was detected', () => {
    useSettings.setState({ source: 'en', target: 'ja' });
    useSettings.getState().swap();
    expect(useSettings.getState()).toMatchObject({ source: 'ja', target: 'en' });

    useSettings.setState({ source: 'auto', target: 'pt-PT' });
    useSettings.getState().swap();
    expect(useSettings.getState()).toMatchObject({ source: 'auto', target: 'pt-PT' });
    useSettings.getState().swap('en');
    expect(useSettings.getState()).toMatchObject({ source: 'pt-PT', target: 'en' });
  });

  it('remembers recently used languages, newest first', () => {
    useSettings.getState().setTarget('ja');
    useSettings.getState().setTarget('sv');
    useSettings.getState().setTarget('ja');
    expect(useSettings.getState().recentLanguages.slice(0, 2)).toEqual(['ja', 'sv']);
  });

  it('completes onboarding with the chosen pair', () => {
    useSettings.getState().completeOnboarding({ speak: ['sv', 'en'], learn: ['pt-PT', 'ja'] });
    expect(useSettings.getState()).toMatchObject({
      hasOnboarded: true,
      source: 'sv',
      target: 'pt-PT',
      myLanguages: ['sv', 'en', 'pt-PT', 'ja'],
    });
  });

  it('stores voice choices per language and can reset', () => {
    useSettings.getState().setVoice('pt-PT', 'voice-1');
    expect(useSettings.getState().voices['pt-PT']).toBe('voice-1');
    useSettings.getState().setVoice('pt-PT', null);
    expect(useSettings.getState().voices['pt-PT']).toBeUndefined();
    useSettings.getState().update({ saveHistory: false });
    useSettings.getState().reset();
    expect(useSettings.getState().saveHistory).toBe(true);
  });

  it('persists to device storage', async () => {
    useSettings.getState().setTheme('dark');
    await Promise.resolve();
    const stored = storedData.get('settings');
    expect(JSON.parse(stored ?? '{}').state.theme).toBe('dark');
  });
});

describe('helpers', () => {
  it('pushRecent de-duplicates, ignores auto and caps the list', () => {
    expect(pushRecent(['en', 'ja'], 'ja')).toEqual(['ja', 'en']);
    expect(pushRecent(['en'], 'auto')).toEqual(['en']);
    const many = Array.from({ length: limits.recentLanguagesMax }, (_, i) => `l${i}`);
    expect(pushRecent(many, 'new')).toHaveLength(limits.recentLanguagesMax);
  });

  it('concreteSource resolves auto to the main language', () => {
    expect(concreteSource('auto', ['sv', 'en'])).toBe('sv');
    expect(concreteSource('auto', [])).toBe('en');
    expect(concreteSource('ja', ['sv'])).toBe('ja');
  });
});
