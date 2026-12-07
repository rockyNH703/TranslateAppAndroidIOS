import { getLocales } from 'expo-localization';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getLanguage } from '@/features/languages/catalog';
import type { LanguageCode, SourceLanguage } from '@/services/api/types';
import { kvStorage } from '@/services/storage/kv';
import { limits } from '@/theme/tokens';

export type ThemePreference = 'system' | 'light' | 'dark';

export const SPEECH_RATES = { slow: 0.75, normal: 1, fast: 1.25 } as const;

export interface SettingsValues {
  theme: ThemePreference;
  source: SourceLanguage;
  target: LanguageCode;
  showPronunciation: boolean;
  formal: boolean;
  speechRate: number;
  /** Preferred text-to-speech voice identifier per language. */
  voices: Partial<Record<LanguageCode, string>>;
  saveHistory: boolean;
  /** Ask the OS to keep speech recognition on the device when it can. */
  onDeviceSpeech: boolean;
  hasOnboarded: boolean;
  myLanguages: LanguageCode[];
  recentLanguages: LanguageCode[];
}

type TogglePatch = Partial<
  Pick<SettingsValues, 'showPronunciation' | 'formal' | 'speechRate' | 'saveHistory' | 'onDeviceSpeech'>
>;

interface SettingsActions {
  setTheme: (theme: ThemePreference) => void;
  setSource: (source: SourceLanguage) => void;
  setTarget: (target: LanguageCode) => void;
  /** Swaps the pair. With auto-detect on, the detected language (if known) becomes the new target. */
  swap: (detectedSource?: LanguageCode) => void;
  update: (patch: TogglePatch) => void;
  setVoice: (language: LanguageCode, voice: string | null) => void;
  completeOnboarding: (input: { speak: LanguageCode[]; learn: LanguageCode[] }) => void;
  reset: () => void;
}

export type SettingsState = SettingsValues & SettingsActions;

function deviceLanguage(): LanguageCode {
  const locale = getLocales()[0];
  if (!locale) return 'en';
  const tag = locale.languageTag;
  if (getLanguage(tag)) return tag;
  const base = locale.languageCode ?? 'en';
  if (base === 'pt') return locale.regionCode === 'BR' ? 'pt-BR' : 'pt-PT';
  if (base === 'zh') return locale.languageScriptCode === 'Hant' ? 'zh-Hant' : 'zh-Hans';
  return getLanguage(base) ? base : 'en';
}

export function defaultSettings(device: LanguageCode = deviceLanguage()): SettingsValues {
  return {
    theme: 'system',
    source: 'auto',
    target: device === 'en' ? 'es' : 'en',
    showPronunciation: true,
    formal: false,
    speechRate: SPEECH_RATES.normal,
    voices: {},
    saveHistory: true,
    onDeviceSpeech: false,
    hasOnboarded: false,
    myLanguages: [device],
    recentLanguages: [],
  };
}

export function pushRecent(recent: readonly LanguageCode[], code: SourceLanguage): LanguageCode[] {
  if (code === 'auto') return [...recent];
  return [code, ...recent.filter((item) => item !== code)].slice(0, limits.recentLanguagesMax);
}

function unique(codes: readonly LanguageCode[]): LanguageCode[] {
  return [...new Set(codes)];
}

export const useSettings = create<SettingsState>()(
  persist(
    (set, get) => ({
      ...defaultSettings(),

      setTheme: (theme) => set({ theme }),

      setSource: (source) => {
        const { target, recentLanguages, source: previous } = get();
        if (source === target) {
          // Picking the target as the source flips the pair instead of producing "English → English".
          set({
            source,
            target: previous === 'auto' ? fallbackTarget(source) : previous,
            recentLanguages: pushRecent(recentLanguages, source),
          });
          return;
        }
        set({ source, recentLanguages: pushRecent(recentLanguages, source) });
      },

      setTarget: (target) => {
        const { source, recentLanguages, target: previous } = get();
        if (source === target) {
          set({ target, source: previous, recentLanguages: pushRecent(recentLanguages, target) });
          return;
        }
        set({ target, recentLanguages: pushRecent(recentLanguages, target) });
      },

      swap: (detectedSource) => {
        const { source, target } = get();
        if (source === 'auto') {
          if (detectedSource && detectedSource !== target) set({ source: target, target: detectedSource });
          return;
        }
        set({ source: target, target: source });
      },

      update: (patch) => set(patch),

      setVoice: (language, voice) => {
        const voices = { ...get().voices };
        if (voice) voices[language] = voice;
        else delete voices[language];
        set({ voices });
      },

      completeOnboarding: ({ speak, learn }) => {
        const current = get();
        const source = speak[0] ?? (current.source === 'auto' ? 'auto' : current.source);
        const target = learn[0] ?? speak.find((code) => code !== source) ?? current.target;
        set({
          hasOnboarded: true,
          myLanguages: unique([...speak, ...learn]),
          source,
          target: target === source ? fallbackTarget(source) : target,
          recentLanguages: unique([...learn, ...speak]).slice(0, limits.recentLanguagesMax),
        });
      },

      reset: () => set(defaultSettings()),
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => kvStorage),
      partialize: (state): SettingsValues => ({
        theme: state.theme,
        source: state.source,
        target: state.target,
        showPronunciation: state.showPronunciation,
        formal: state.formal,
        speechRate: state.speechRate,
        voices: state.voices,
        saveHistory: state.saveHistory,
        onDeviceSpeech: state.onDeviceSpeech,
        hasOnboarded: state.hasOnboarded,
        myLanguages: state.myLanguages,
        recentLanguages: state.recentLanguages,
      }),
    },
  ),
);

function fallbackTarget(source: SourceLanguage): LanguageCode {
  return source === 'en' ? 'es' : 'en';
}

/** Concrete source language for features that cannot auto-detect (speech recognition needs a locale). */
export function concreteSource(source: SourceLanguage, myLanguages: readonly LanguageCode[]): LanguageCode {
  return source === 'auto' ? (myLanguages[0] ?? 'en') : source;
}
