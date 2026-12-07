/* eslint-env jest */
/**
 * In-memory stand-ins for native modules, so stores, services and screens run under Jest.
 * Each mock keeps the real module's API shape; nothing here is used by the app itself.
 */

jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map();
  const Storage = {
    getItemSync: (key) => (data.has(key) ? data.get(key) : null),
    setItemSync: (key, value) => void data.set(key, value),
    removeItemSync: (key) => data.delete(key),
    getItem: async (key) => (data.has(key) ? data.get(key) : null),
    setItem: async (key, value) => void data.set(key, value),
    removeItem: async (key) => data.delete(key),
    clear: async () => data.clear(),
    __data: data,
  };
  return { __esModule: true, default: Storage, Storage };
});

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => ({ execAsync: jest.fn(async () => {}), closeAsync: jest.fn(async () => {}) })),
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
  getAvailableVoicesAsync: jest.fn(async () => [
    { identifier: 'pt-PT-voice', name: 'Joana', language: 'pt-PT', quality: 'Default' },
    { identifier: 'pt-BR-voice', name: 'Luciana', language: 'pt-BR', quality: 'Default' },
    { identifier: 'en-US-voice', name: 'Samantha', language: 'en-US', quality: 'Enhanced' },
  ]),
}));

jest.mock('expo-speech-recognition', () => {
  const listeners = new Map();
  const ExpoSpeechRecognitionModule = {
    isRecognitionAvailable: jest.fn(() => true),
    supportsOnDeviceRecognition: jest.fn(() => false),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true, status: 'granted', expires: 'never' })),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
  };
  const { useEffect, useRef } = require('react');
  function useSpeechRecognitionEvent(name, listener) {
    const ref = useRef(listener);
    ref.current = listener;
    useEffect(() => {
      const wrapped = (event) => ref.current(event);
      const set = listeners.get(name) ?? new Set();
      set.add(wrapped);
      listeners.set(name, set);
      return () => set.delete(wrapped);
    }, [name]);
  }
  /** Test helper: emit a recognizer event to every mounted listener. */
  function __emit(name, event) {
    for (const listener of listeners.get(name) ?? []) listener(event);
  }
  return { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent, __emit };
});

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(async () => undefined),
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
  getStringAsync: jest.fn(async () => ''),
}));

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageTag: 'en-US', languageCode: 'en', regionCode: 'US', languageScriptCode: null }],
}));

jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: jest.fn(async () => undefined) }));

jest.mock('expo-secure-store', () => {
  const data = new Map();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 'AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY',
    getItemAsync: jest.fn(async (key) => (data.has(key) ? data.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => void data.set(key, value)),
    deleteItemAsync: jest.fn(async (key) => void data.delete(key)),
    __data: data,
  };
});

// Reanimated 4 + worklets: use the official mocks (the real modules need the native worklet runtime).
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'));
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
