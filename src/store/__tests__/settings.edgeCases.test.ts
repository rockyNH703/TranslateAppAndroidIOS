import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { Locale } from 'expo-localization';

import type { LanguageCode } from '@/services/api/types';
import { limits } from '@/theme/tokens';

import { defaultSettings, SPEECH_RATES, useSettings } from '../settings';

/** Cases settings.test.ts leaves out: conflicts without auto-detect, onboarding fallbacks, device language. */

// The module object settings.ts reads getLocales from (jest.setup.js mocks it).
const localization = jest.requireMock<typeof import('expo-localization')>('expo-localization');

type LocaleFields = Pick<Locale, 'languageTag' | 'languageCode' | 'regionCode' | 'languageScriptCode'>;

function deviceLocales(...items: LocaleFields[]): void {
  // The type promises at least one locale; settings.ts still guards against none.
  jest.spyOn(localization, 'getLocales').mockReturnValue(items as unknown as ReturnType<typeof localization.getLocales>);
}

beforeEach(() => {
  useSettings.setState(defaultSettings('en'));
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('settings store: language pair', () => {
  it('sets a different source and remembers it as recent', () => {
    useSettings.setState({ source: 'en', target: 'ja', recentLanguages: ['ja'] });

    useSettings.getState().setSource('sv');

    expect(useSettings.getState()).toMatchObject({ source: 'sv', target: 'ja', recentLanguages: ['sv', 'ja'] });
  });

  it('turns auto-detect on without touching the recent languages', () => {
    useSettings.setState({ source: 'en', target: 'ja', recentLanguages: ['ja'] });

    useSettings.getState().setSource('auto');

    expect(useSettings.getState()).toMatchObject({ source: 'auto', target: 'ja', recentLanguages: ['ja'] });
  });

  it('moves the old source to the target when the target is picked as source', () => {
    useSettings.setState({ source: 'en', target: 'ja' });

    useSettings.getState().setSource('ja');

    expect(useSettings.getState()).toMatchObject({ source: 'ja', target: 'en' });
  });

  it('falls back to Spanish when English is picked as source over an auto pair into English', () => {
    useSettings.setState({ source: 'auto', target: 'en' });

    useSettings.getState().setSource('en');

    expect(useSettings.getState()).toMatchObject({ source: 'en', target: 'es' });
  });

  it('does not swap an auto pair when the detected language is already the target', () => {
    useSettings.setState({ source: 'auto', target: 'pt-PT' });

    useSettings.getState().swap('pt-PT');

    expect(useSettings.getState()).toMatchObject({ source: 'auto', target: 'pt-PT' });
  });
});

describe('settings store: preferences', () => {
  it('updates only the preferences in the patch', () => {
    useSettings.getState().update({ formal: true, speechRate: SPEECH_RATES.fast });

    expect(useSettings.getState()).toMatchObject({
      formal: true,
      speechRate: SPEECH_RATES.fast,
      showPronunciation: true,
      saveHistory: true,
      onDeviceSpeech: false,
    });
  });

  it('reset clears onboarding, the pair and voices', () => {
    useSettings.getState().completeOnboarding({ speak: ['sv'], learn: ['ja'] });
    useSettings.getState().setVoice('ja', 'voice-ja');

    useSettings.getState().reset();

    expect(useSettings.getState()).toMatchObject(defaultSettings());
    // toMatchObject treats {} as a subset, so check the voices exactly.
    expect(useSettings.getState().voices).toEqual({});
  });
});

describe('settings store: onboarding', () => {
  it('keeps auto-detect when no spoken language was chosen', () => {
    useSettings.getState().completeOnboarding({ speak: [], learn: ['ja'] });

    expect(useSettings.getState()).toMatchObject({ hasOnboarded: true, source: 'auto', target: 'ja', myLanguages: ['ja'] });
  });

  it('keeps the current pair when nothing was chosen', () => {
    useSettings.setState({ source: 'de', target: 'fr' });

    useSettings.getState().completeOnboarding({ speak: [], learn: [] });

    expect(useSettings.getState()).toMatchObject({ hasOnboarded: true, source: 'de', target: 'fr', myLanguages: [] });
  });

  it('targets a second spoken language when nothing is being learned', () => {
    useSettings.getState().completeOnboarding({ speak: ['sv', 'en'], learn: [] });

    expect(useSettings.getState()).toMatchObject({ source: 'sv', target: 'en' });
  });

  it('never ends with the same language on both sides', () => {
    useSettings.getState().completeOnboarding({ speak: ['en'], learn: ['en'] });

    expect(useSettings.getState()).toMatchObject({ source: 'en', target: 'es', myLanguages: ['en'] });
  });

  it('lists learned languages first in the capped recent languages', () => {
    useSettings.getState().completeOnboarding({ speak: ['sv', 'en', 'de', 'fr'], learn: ['pt-PT', 'ja', 'ko', 'it'] });

    const { recentLanguages, myLanguages } = useSettings.getState();
    expect(recentLanguages).toHaveLength(limits.recentLanguagesMax);
    expect(recentLanguages.slice(0, 5)).toEqual(['pt-PT', 'ja', 'ko', 'it', 'sv']);
    expect(myLanguages).toEqual(['sv', 'en', 'de', 'fr', 'pt-PT', 'ja', 'ko', 'it']);
  });
});

describe('defaultSettings: device language', () => {
  const NO_SCRIPT = { regionCode: null, languageScriptCode: null };

  it.each<[string, LocaleFields, LanguageCode]>([
    ['a catalogue tag as is', { languageTag: 'ja', languageCode: 'ja', ...NO_SCRIPT }, 'ja'],
    ['the base language of a regional tag', { languageTag: 'fr-CA', languageCode: 'fr', regionCode: 'CA', languageScriptCode: null }, 'fr'],
    ['English when the language code is missing', { languageTag: 'und', languageCode: null, ...NO_SCRIPT }, 'en'],
    ['Brazilian Portuguese for Brazil', { languageTag: 'pt-Latn-BR', languageCode: 'pt', regionCode: 'BR', languageScriptCode: 'Latn' }, 'pt-BR'],
    ['European Portuguese elsewhere', { languageTag: 'pt-AO', languageCode: 'pt', regionCode: 'AO', languageScriptCode: null }, 'pt-PT'],
    ['Traditional Chinese for the Hant script', { languageTag: 'zh-Hant-TW', languageCode: 'zh', regionCode: 'TW', languageScriptCode: 'Hant' }, 'zh-Hant'],
    ['Simplified Chinese otherwise', { languageTag: 'zh-CN', languageCode: 'zh', regionCode: 'CN', languageScriptCode: null }, 'zh-Hans'],
    ['English for a language outside the catalogue', { languageTag: 'xx-YY', languageCode: 'xx', regionCode: 'YY', languageScriptCode: null }, 'en'],
  ])('uses %s', (_case, deviceLocale, expected) => {
    deviceLocales(deviceLocale);

    expect(defaultSettings().myLanguages).toEqual([expected]);
  });

  it('uses English, translating into Spanish, when the device reports no locale', () => {
    deviceLocales();

    expect(defaultSettings()).toMatchObject({ myLanguages: ['en'], target: 'es' });
  });
});
