import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import * as Speech from 'expo-speech';
import { router } from 'expo-router';
import { Alert } from 'react-native';

import { renderWithProviders } from '@/features/history/test-utils';
import { stopSpeaking, usePlayback } from '@/services/speech/tts';
import { useSaved, type Phrasebook, type SavedPhrase } from '@/store/saved';

import { PhrasebookScreen } from '../PhrasebookScreen';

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
    measureParentSize: size(390, 600),
    measureFirstChildLayout: size(390, 600),
    measureItemLayout: size(390, 68),
  };
});

const BOOK: Phrasebook = { id: 'b_lisbon', title: 'Lisbon trip', language: 'pt-PT', createdAt: 1 };

function phrase(id: string, translatedText: string, sourceText: string, phrasebookId: string | null): SavedPhrase {
  return { id, key: id, source: 'en', target: 'pt-PT', sourceText, translatedText, createdAt: 0, phrasebookId };
}

const PHRASES: SavedPhrase[] = [
  phrase('p1', 'A conta, por favor', 'The bill, please', 'b_lisbon'),
  phrase('p2', 'Bom dia', 'Good morning', null),
  phrase('p3', 'Onde fica a farmácia?', 'Where is the pharmacy?', 'b_lisbon'),
];

const alertSpy = jest.spyOn(Alert, 'alert');

async function chooseAlertButton(text: string) {
  const button = alertSpy.mock.calls.at(-1)?.[2]?.find((item) => item.text === text);
  if (!button) throw new Error(`No "${text}" button in the alert`);
  await act(async () => button.onPress?.());
}

describe('PhrasebookScreen', () => {
  beforeEach(() => {
    useSaved.setState({ phrases: PHRASES, phrasebooks: [BOOK] });
    alertSpy.mockImplementation(() => undefined);
  });

  afterEach(async () => {
    await act(async () => {
      stopSpeaking();
      useSaved.setState({ phrases: [], phrasebooks: [] });
    });
    jest.clearAllMocks();
  });

  it('shows the phrasebook and only its phrases', async () => {
    await renderWithProviders(<PhrasebookScreen id="b_lisbon" />);
    expect(screen.getByRole('header', { name: 'Lisbon trip' })).toBeOnTheScreen();
    expect(screen.getByText('2 phrases in Portuguese (Portugal)')).toBeOnTheScreen();
    expect(screen.getByText('A conta, por favor')).toBeOnTheScreen();
    expect(screen.getByText('Onde fica a farmácia?')).toBeOnTheScreen();
    expect(screen.queryByText('Bom dia')).toBeNull();
  });

  it('plays every phrase as one utterance and stops', async () => {
    await renderWithProviders(<PhrasebookScreen id="b_lisbon" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Play all' }));
    expect(Speech.speak).toHaveBeenCalledWith(
      'A conta, por favor. Onde fica a farmácia?',
      expect.objectContaining({ language: 'pt-PT' }),
    );
    expect(usePlayback.getState().playingId).toBe('book-b_lisbon');

    await fireEvent.press(screen.getByRole('button', { name: 'Stop' }));
    expect(Speech.stop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Play all' })).toBeOnTheScreen();
  });

  it('stops "Play all" when the screen goes away', async () => {
    const { unmount } = await renderWithProviders(<PhrasebookScreen id="b_lisbon" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Play all' }));
    await unmount();
    expect(usePlayback.getState().playingId).toBeNull();
  });

  it('is empty, with Play all disabled, when no phrase is filed yet', async () => {
    useSaved.setState({ phrases: PHRASES.map((item) => ({ ...item, phrasebookId: null })) });
    await renderWithProviders(<PhrasebookScreen id="b_lisbon" />);
    expect(screen.getByText('No phrases here yet')).toBeOnTheScreen();
    expect(screen.getByText('0 phrases in Portuguese (Portugal)')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Play all' })).toBeDisabled();
  });

  it('opens the rename form from the options menu', async () => {
    await renderWithProviders(<PhrasebookScreen id="b_lisbon" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Phrasebook options' }));
    expect(alertSpy).toHaveBeenCalledWith('Lisbon trip', undefined, expect.any(Array));

    await chooseAlertButton('Rename');
    expect(router.push).toHaveBeenCalledWith({ pathname: '/phrasebook/new', params: { id: 'b_lisbon' } });
  });

  it('deletes the phrasebook after confirmation and keeps its phrases saved', async () => {
    const { unmount } = await renderWithProviders(<PhrasebookScreen id="b_lisbon" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Phrasebook options' }));
    await chooseAlertButton('Delete phrasebook');
    expect(alertSpy).toHaveBeenLastCalledWith('Delete Lisbon trip?', 'The phrases in it stay in Saved.', expect.any(Array));

    await chooseAlertButton('Cancel');
    expect(router.back).not.toHaveBeenCalled();

    await chooseAlertButton('Delete');
    expect(router.back).toHaveBeenCalled();
    // Committed once the screen has gone, so it does not flash empty while it animates away.
    await unmount();
    expect(useSaved.getState().phrasebooks).toEqual([]);
    expect(useSaved.getState().phrases).toHaveLength(3);
    expect(useSaved.getState().phrases.every((item) => item.phrasebookId === null)).toBe(true);
  });

  it('takes a phrase out of the phrasebook on long press, keeping it saved', async () => {
    await renderWithProviders(<PhrasebookScreen id="b_lisbon" />);
    const row = screen.getByTestId('phrase-row-p1');
    expect(row.props.accessibilityActions).toEqual([{ name: 'removeFromPhrasebook', label: 'Remove from phrasebook' }]);

    await fireEvent(row, 'longPress');
    expect(alertSpy).toHaveBeenCalledWith('A conta, por favor', 'It stays in your saved phrases.', expect.any(Array));
    await chooseAlertButton('Remove from phrasebook');
    expect(useSaved.getState().phrases.find((item) => item.id === 'p1')?.phrasebookId).toBeNull();
    expect(screen.queryByText('A conta, por favor')).toBeNull();
    expect(screen.getByText('1 phrase in Portuguese (Portugal)')).toBeOnTheScreen();
  });

  it('shows a way back for an unknown phrasebook', async () => {
    await renderWithProviders(<PhrasebookScreen id="b_missing" />);
    expect(screen.getByText('Phrasebook not found')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to Saved' }));
    expect(router.back).toHaveBeenCalled();
  });
});
