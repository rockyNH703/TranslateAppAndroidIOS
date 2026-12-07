import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { renderWithProviders } from '@/features/history/test-utils';
import { stopSpeaking } from '@/services/speech/tts';
import { useSaved, type Phrasebook, type SavedPhrase } from '@/store/saved';

import { SavedScreen } from '../SavedScreen';

// Stand-ins for two shared Jest setup gaps (see features/history/test-mocks.ts).
jest.mock('@/components/icons', () =>
  jest.requireActual<typeof import('@/features/history/test-mocks')>('@/features/history/test-mocks').iconsStub(),
);
jest.mock('react-native-reanimated', () =>
  jest.requireActual<typeof import('@/features/history/test-mocks')>('@/features/history/test-mocks').reanimatedStub(),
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
    measureItemLayout: size(390, 68),
  };
});

const BOOKS: Phrasebook[] = [
  { id: 'b_lisbon', title: 'Lisbon trip', language: 'pt-PT', createdAt: 2 },
  { id: 'b_kyoto', title: 'Kyoto trip', language: 'ja', createdAt: 1 },
];

function phrase(overrides: Partial<SavedPhrase> & Pick<SavedPhrase, 'id' | 'sourceText' | 'translatedText'>): SavedPhrase {
  return {
    key: `en|pt-PT|${overrides.sourceText.toLowerCase()}`,
    source: 'en',
    target: 'pt-PT',
    createdAt: 1,
    phrasebookId: null,
    ...overrides,
  };
}

const PHRASES: SavedPhrase[] = [
  phrase({ id: 'p1', sourceText: 'The bill, please', translatedText: 'A conta, por favor', phrasebookId: 'b_lisbon' }),
  phrase({ id: 'p2', target: 'ja', sourceText: 'Check, please', translatedText: 'お会計お願いします' }),
  phrase({ id: 'p3', sourceText: 'Where is the pharmacy?', translatedText: 'Onde fica a farmácia?' }),
];

const alertSpy = jest.spyOn(Alert, 'alert');

async function chooseAlertButton(text: string) {
  const button = alertSpy.mock.calls.at(-1)?.[2]?.find((item) => item.text === text);
  if (!button) throw new Error(`No "${text}" button in the alert`);
  await act(async () => button.onPress?.());
}

const rowIds = () => screen.getAllByTestId(/^phrase-row-/).map((row) => String(row.props.testID).replace('phrase-row-', ''));

describe('SavedScreen', () => {
  beforeEach(() => {
    useSaved.setState({ phrases: PHRASES, phrasebooks: BOOKS });
    alertSpy.mockImplementation(() => undefined);
  });

  afterEach(async () => {
    // The screen is still mounted here (RNTL unmounts later), so store resets go through act.
    await act(async () => {
      stopSpeaking();
      useSaved.setState({ phrases: [], phrasebooks: [] });
    });
    jest.clearAllMocks();
  });

  it('shows phrasebooks with their counts and the starred phrases', async () => {
    await renderWithProviders(<SavedScreen />);
    expect(screen.getByRole('button', { name: 'Lisbon trip, Portuguese (Portugal), 1 phrase' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Kyoto trip, Japanese, 0 phrases' })).toBeOnTheScreen();
    expect(screen.getByText('Starred phrases, 3')).toBeOnTheScreen();
    expect(rowIds()).toEqual(['p1', 'p2', 'p3']);
    expect(screen.getByText('A conta, por favor')).toBeOnTheScreen();
    expect(screen.getByText('The bill, please')).toBeOnTheScreen();
  });

  it('opens a phrasebook and starts new ones', async () => {
    await renderWithProviders(<SavedScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Lisbon trip, Portuguese (Portugal), 1 phrase' }));
    expect(router.push).toHaveBeenCalledWith('/phrasebook/b_lisbon');

    const [headerButton, tailCard] = screen.getAllByRole('button', { name: 'New phrasebook' });
    await fireEvent.press(headerButton!);
    await fireEvent.press(tailCard!);
    expect(router.push).toHaveBeenNthCalledWith(2, '/phrasebook/new');
    expect(router.push).toHaveBeenNthCalledWith(3, '/phrasebook/new');
  });

  it('plays a phrase and stops it on a second tap', async () => {
    await renderWithProviders(<SavedScreen />);
    const row = screen.getByTestId('phrase-row-p1');
    await fireEvent.press(row);
    expect(Speech.speak).toHaveBeenCalledWith('A conta, por favor', expect.objectContaining({ language: 'pt-PT' }));
    expect(row).toHaveAccessibleName(/Playing/);

    await fireEvent.press(row);
    expect(Speech.stop).toHaveBeenCalled();
    expect(row).not.toHaveAccessibleName(/Playing/);
  });

  it('removes a phrase from the long-press menu', async () => {
    await renderWithProviders(<SavedScreen />);
    await fireEvent(screen.getByTestId('phrase-row-p2'), 'longPress');
    expect(alertSpy).toHaveBeenCalledWith('お会計お願いします', 'Check, please', expect.any(Array));

    await chooseAlertButton('Remove');
    expect(useSaved.getState().phrases.map((item) => item.id)).toEqual(['p1', 'p3']);
    expect(screen.queryByText('お会計お願いします')).toBeNull();
  });

  it('files a phrase in a phrasebook of the same language', async () => {
    await renderWithProviders(<SavedScreen />);
    await fireEvent(screen.getByTestId('phrase-row-p3'), 'longPress');
    await chooseAlertButton('Add to phrasebook…');

    expect(screen.getByText('Add to phrasebook')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'No phrasebook' })).toBeSelected();
    expect(screen.queryByRole('button', { name: 'Kyoto trip' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Lisbon trip' }));
    expect(useSaved.getState().phrases.find((item) => item.id === 'p3')?.phrasebookId).toBe('b_lisbon');
    expect(screen.queryByText('Add to phrasebook')).toBeNull();
    expect(screen.getByRole('button', { name: 'Lisbon trip, Portuguese (Portugal), 2 phrases' })).toBeOnTheScreen();
  });

  it('offers the same choices as accessibility actions', async () => {
    await renderWithProviders(<SavedScreen />);
    const row = screen.getByTestId('phrase-row-p2');
    expect(row.props.accessibilityActions).toEqual([
      { name: 'addToPhrasebook', label: 'Add to phrasebook' },
      { name: 'remove', label: 'Remove' },
    ]);

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'addToPhrasebook' } });
    expect(screen.getByRole('button', { name: 'Kyoto trip' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'remove' } });
    expect(useSaved.getState().phrases.map((item) => item.id)).toEqual(['p1', 'p3']);
  });

  it('explains when no phrasebook matches the phrase language', async () => {
    useSaved.setState({ phrasebooks: BOOKS.filter((book) => book.language !== 'ja') });
    await renderWithProviders(<SavedScreen />);
    await fireEvent(screen.getByTestId('phrase-row-p2'), 'accessibilityAction', {
      nativeEvent: { actionName: 'addToPhrasebook' },
    });
    expect(
      screen.getByText('You have no phrasebooks in Japanese yet. Create one first, then add this phrase to it.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Lisbon trip' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'No phrasebook' }));
    expect(useSaved.getState().phrases.find((item) => item.id === 'p2')?.phrasebookId).toBeNull();
    expect(screen.queryByText('Add to phrasebook')).toBeNull();
  });

  // FlashList keeps recycled cells in their first order and positions them absolutely, so the order itself is
  // covered by buildPhraseItems (savedList.test.ts); this checks the control.
  it('toggles the sort order between most recent and A to Z', async () => {
    await renderWithProviders(<SavedScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sort: most recent' }));
    expect(screen.getByText('A–Z')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Sort: A to Z' }));
    expect(screen.getByText('Recent')).toBeOnTheScreen();
    expect(rowIds().sort()).toEqual(['p1', 'p2', 'p3']);
  });

  it('adds a search field for longer lists and matches without accents', async () => {
    const extra = Array.from({ length: 4 }, (_, index) =>
      phrase({ id: `x${index}`, sourceText: `Extra ${index}`, translatedText: `Frase ${index}` }),
    );
    useSaved.setState({ phrases: [...PHRASES, ...extra] });
    await renderWithProviders(<SavedScreen />);

    await fireEvent.changeText(screen.getByLabelText('Search saved phrases'), 'FARMACIA');
    expect(rowIds()).toEqual(['p3']);

    await fireEvent.changeText(screen.getByLabelText('Search saved phrases'), 'nothing like this');
    expect(screen.getByText('Nothing matches')).toBeOnTheScreen();
  });

  it('starts empty with a way to translate', async () => {
    useSaved.setState({ phrases: [], phrasebooks: [] });
    await renderWithProviders(<SavedScreen />);
    expect(screen.getByText('Nothing saved yet')).toBeOnTheScreen();
    expect(screen.queryByText(/Starred phrases/)).toBeNull();
    expect(screen.queryByLabelText('Search saved phrases')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Translate something' }));
    expect(router.navigate).toHaveBeenCalledWith('/');
  });
});
