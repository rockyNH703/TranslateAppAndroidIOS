import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { useDraft } from '@/store/draft';
import { useHistory, type HistoryEntry } from '@/store/history';
import { useSaved } from '@/store/saved';
import { defaultSettings, useSettings } from '@/store/settings';

import { HistoryScreen } from '../HistoryScreen';
import { renderWithProviders } from '../test-utils';

// Stand-ins for two shared Jest setup gaps (see test-mocks.ts).
jest.mock('@/components/icons', () => jest.requireActual<typeof import('../test-mocks')>('../test-mocks').iconsStub());
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('../test-mocks')>('../test-mocks').reanimatedStub(),
);

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) },
  useLocalSearchParams: jest.fn(() => ({})),
  useIsFocused: jest.fn(() => true),
}));

// FlashList measures native views; give it a phone-sized window so it renders rows under Jest.
jest.mock('@shopify/flash-list/dist/recyclerview/utils/measureLayout', () => {
  const actual = jest.requireActual<object>('@shopify/flash-list/dist/recyclerview/utils/measureLayout');
  const size = (width: number, height: number) => () => ({ x: 0, y: 0, width, height });
  return {
    ...actual,
    measureParentSize: size(390, 844),
    measureFirstChildLayout: size(390, 844),
    measureItemLayout: size(390, 72),
  };
});

const today = new Date();
const at = (daysAgo: number, hours: number, minutes: number) =>
  new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo, hours, minutes).getTime();

function entry(overrides: Partial<HistoryEntry> & Pick<HistoryEntry, 'id'>): HistoryEntry {
  return {
    kind: 'text',
    source: 'en',
    target: 'pt-PT',
    sourceText: 'Where is the nearest pharmacy?',
    translatedText: 'Onde fica a farmácia mais próxima?',
    isDemo: false,
    createdAt: at(0, 9, 38),
    updatedAt: at(0, 9, 38),
    ...overrides,
  };
}

const ENTRIES: HistoryEntry[] = [
  entry({ id: 'a', isDemo: true }),
  entry({
    id: 'b',
    kind: 'voice',
    source: 'pt-PT',
    target: 'en',
    sourceText: 'Obrigado pela ajuda',
    translatedText: 'Thanks for the help',
    updatedAt: at(0, 9, 12),
  }),
  entry({
    id: 'c',
    kind: 'conversation',
    source: 'en',
    target: 'ja',
    sourceText: 'Is this the bus stop?',
    translatedText: 'ここはバス停ですか？',
    updatedAt: at(1, 14, 12),
    turns: [
      { id: 't1', speaker: 'me', source: 'en', target: 'ja', sourceText: 'Is this the bus stop?', translatedText: 'ここはバス停ですか？', createdAt: at(1, 14, 12) },
      { id: 't2', speaker: 'them', source: 'ja', target: 'en', sourceText: 'はい', translatedText: 'Yes', createdAt: at(1, 14, 13) },
    ],
  }),
];

const alertSpy = jest.spyOn(Alert, 'alert');

/** Presses a button of the most recent Alert.alert call. */
async function chooseAlertButton(text: string) {
  const button = alertSpy.mock.calls.at(-1)?.[2]?.find((item) => item.text === text);
  if (!button) throw new Error(`No "${text}" button in the alert`);
  await act(async () => button.onPress?.());
}

describe('HistoryScreen', () => {
  beforeEach(() => {
    useSettings.setState(defaultSettings('en'));
    useHistory.setState({ entries: ENTRIES });
    alertSpy.mockImplementation(() => undefined);
  });

  afterEach(async () => {
    // The screen is still mounted here (RNTL unmounts later), so store resets go through act.
    await act(async () => {
      useHistory.setState({ entries: [] });
      useSaved.setState({ phrases: [], phrasebooks: [] });
      useDraft.setState({ text: '' });
    });
    jest.clearAllMocks();
  });

  it('groups entries into Today and Yesterday', async () => {
    await renderWithProviders(<HistoryScreen />);
    expect(screen.getByText('Today')).toBeOnTheScreen();
    expect(screen.getByText('Yesterday')).toBeOnTheScreen();
    expect(screen.getByText('Where is the nearest pharmacy?')).toBeOnTheScreen();
    expect(screen.getByText('EN to PT, 09:38')).toBeOnTheScreen();
    expect(screen.getByText('Demo')).toBeOnTheScreen();
    expect(screen.getByText('Conversation, 2 turns')).toBeOnTheScreen();
    expect(screen.getByText('EN and JA, 14:12')).toBeOnTheScreen();
  });

  it('filters by kind with the chips', async () => {
    await renderWithProviders(<HistoryScreen />);
    const voice = screen.getByRole('button', { name: 'Voice, 1' });
    await fireEvent.press(voice);
    expect(voice).toBeSelected();
    expect(screen.getByText('Obrigado pela ajuda')).toBeOnTheScreen();
    expect(screen.queryByText('Where is the nearest pharmacy?')).toBeNull();
    expect(screen.queryByText('Yesterday')).toBeNull();
  });

  it('searches without caring about case or accents', async () => {
    await renderWithProviders(<HistoryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Search history' }));
    await fireEvent.changeText(screen.getByLabelText('Search translations'), 'FARMACIA');
    expect(screen.getByText('Where is the nearest pharmacy?')).toBeOnTheScreen();
    expect(screen.queryByText('Obrigado pela ajuda')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Search translations'), 'no such phrase');
    expect(screen.getByText('Nothing matches')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText('Obrigado pela ajuda')).toBeOnTheScreen();
  });

  it('deletes an entry after the long-press confirmation', async () => {
    await renderWithProviders(<HistoryScreen />);
    await fireEvent(screen.getByTestId('history-row-a'), 'longPress');
    expect(alertSpy).toHaveBeenCalledWith('Delete this translation?', 'Where is the nearest pharmacy?', expect.any(Array));

    await chooseAlertButton('Delete');
    expect(useHistory.getState().entries.map((item) => item.id)).toEqual(['b', 'c']);
    expect(screen.queryByText('Where is the nearest pharmacy?')).toBeNull();
  });

  it('offers delete and save as accessibility actions', async () => {
    await renderWithProviders(<HistoryScreen />);
    const row = screen.getByTestId('history-row-b');
    expect(row.props.accessibilityActions).toEqual([
      { name: 'delete', label: 'Delete' },
      { name: 'save', label: 'Save phrase' },
    ]);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'save' } });
    expect(useSaved.getState().phrases[0]?.sourceText).toBe('Obrigado pela ajuda');

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });
    expect(alertSpy).toHaveBeenCalledWith('Delete this translation?', 'Obrigado pela ajuda', expect.any(Array));
  });

  it('asks before clearing all history', async () => {
    await renderWithProviders(<HistoryScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Search history' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Clear all history' }));
    expect(alertSpy).toHaveBeenCalledWith(
      'Clear all history?',
      'This removes every translation saved on this phone.',
      expect.any(Array),
    );

    await chooseAlertButton('Cancel');
    expect(useHistory.getState().entries).toHaveLength(3);

    await chooseAlertButton('Clear');
    expect(useHistory.getState().entries).toEqual([]);
    expect(screen.getByText('No translations yet')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Clear all history' })).toBeDisabled();

    // The search closed with the history, so new entries do not reopen it (and the keyboard) on their own.
    await act(async () => useHistory.setState({ entries: ENTRIES }));
    expect(screen.queryByLabelText('Search translations')).toBeNull();
    expect(screen.getByRole('button', { name: 'Search history' })).not.toBeSelected();
  });

  it('stars a translation and takes the star off again', async () => {
    await renderWithProviders(<HistoryScreen />);
    const star = () => screen.getByTestId('history-star-a', { includeHiddenElements: true });
    await fireEvent.press(star());
    expect(useSaved.getState().phrases).toEqual([
      expect.objectContaining({ source: 'en', target: 'pt-PT', translatedText: 'Onde fica a farmácia mais próxima?' }),
    ]);
    expect(star()).toHaveAccessibleName('Remove from saved');

    await fireEvent.press(star());
    expect(useSaved.getState().phrases).toEqual([]);
  });

  it('opens a typed entry in Translate and a conversation in its own screen', async () => {
    useSettings.setState({ source: 'auto', target: 'es' });
    await renderWithProviders(<HistoryScreen />);

    await fireEvent.press(screen.getByTestId('history-row-b'));
    expect(useSettings.getState()).toEqual(expect.objectContaining({ source: 'pt-PT', target: 'en' }));
    expect(useDraft.getState().text).toBe('Obrigado pela ajuda');
    expect(router.navigate).toHaveBeenCalledWith('/');

    await fireEvent.press(screen.getByTestId('history-row-c'));
    expect(router.push).toHaveBeenCalledWith('/translation/c');
  });

  it('starts empty with a way to translate', async () => {
    useHistory.setState({ entries: [] });
    await renderWithProviders(<HistoryScreen />);
    expect(screen.getByText('No translations yet')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Start translating' }));
    expect(router.navigate).toHaveBeenCalledWith('/');
  });

  it('says so when history is turned off', async () => {
    useHistory.setState({ entries: [] });
    useSettings.setState({ saveHistory: false });
    await renderWithProviders(<HistoryScreen />);
    expect(screen.getByText('History is off')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Open Settings' }));
    expect(router.push).toHaveBeenCalledWith('/settings');
  });
});
