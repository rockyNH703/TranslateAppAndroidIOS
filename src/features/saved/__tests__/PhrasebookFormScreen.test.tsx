import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { renderWithProviders } from '@/features/history/test-utils';
import { useSaved } from '@/store/saved';
import { defaultSettings, useSettings } from '@/store/settings';

import { PhrasebookFormScreen } from '../PhrasebookFormScreen';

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

const nameField = () => screen.getByLabelText('Name');
const createButton = () => screen.getByRole('button', { name: 'Create phrasebook' });

describe('PhrasebookFormScreen', () => {
  beforeEach(() => {
    useSettings.setState({
      ...defaultSettings('en'),
      target: 'pt-PT',
      recentLanguages: ['ja', 'pt-PT'],
      myLanguages: ['en'],
    });
  });

  afterEach(async () => {
    await act(async () => useSaved.setState({ phrases: [], phrasebooks: [] }));
    jest.clearAllMocks();
  });

  it('blocks an empty name and explains why after a submit attempt', async () => {
    await renderWithProviders(<PhrasebookFormScreen id={null} />);
    expect(screen.getByText('New phrasebook')).toBeOnTheScreen();
    expect(createButton()).toBeDisabled();
    expect(screen.queryByText('Give the phrasebook a name.')).toBeNull();

    await fireEvent.changeText(nameField(), '   ');
    expect(createButton()).toBeDisabled();
    await fireEvent(nameField(), 'submitEditing');
    expect(screen.getByText('Give the phrasebook a name.')).toBeOnTheScreen();
    expect(useSaved.getState().phrasebooks).toEqual([]);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('shows the error once the field loses focus', async () => {
    await renderWithProviders(<PhrasebookFormScreen id={null} />);
    await fireEvent(nameField(), 'blur');
    expect(screen.getByText('Give the phrasebook a name.')).toBeOnTheScreen();

    await fireEvent.changeText(nameField(), 'Porto');
    expect(screen.queryByText('Give the phrasebook a name.')).toBeNull();
  });

  it('creates a phrasebook in the target language and opens it', async () => {
    await renderWithProviders(<PhrasebookFormScreen id={null} />);
    expect(screen.getByRole('radio', { name: 'Portuguese (Portugal)' })).toBeChecked();
    expect(screen.getAllByRole('radio').map((radio) => radio.props.accessibilityLabel)).toEqual([
      'Portuguese (Portugal)',
      'Japanese',
      'English',
    ]);

    await fireEvent.changeText(nameField(), '  Lisbon   trip ');
    expect(createButton()).toBeEnabled();
    await fireEvent.press(createButton());

    const [book] = useSaved.getState().phrasebooks;
    expect(book).toEqual(expect.objectContaining({ title: 'Lisbon trip', language: 'pt-PT' }));
    expect(router.replace).toHaveBeenCalledWith(`/phrasebook/${book?.id}`);
  });

  it('creates it in the language chosen', async () => {
    await renderWithProviders(<PhrasebookFormScreen id={null} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Japanese' }));
    expect(screen.getByRole('radio', { name: 'Japanese' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Portuguese (Portugal)' })).not.toBeChecked();

    await fireEvent.changeText(nameField(), 'Kyoto trip');
    await fireEvent(nameField(), 'submitEditing');
    expect(useSaved.getState().phrasebooks[0]).toEqual(expect.objectContaining({ title: 'Kyoto trip', language: 'ja' }));
  });

  it('renames an existing phrasebook', async () => {
    useSaved.setState({ phrasebooks: [{ id: 'b_lisbon', title: 'Lisbon trip', language: 'pt-PT', createdAt: 1 }] });
    await renderWithProviders(<PhrasebookFormScreen id="b_lisbon" />);
    expect(screen.getByText('Rename phrasebook')).toBeOnTheScreen();
    expect(nameField().props.value).toBe('Lisbon trip');
    expect(screen.queryAllByRole('radio')).toEqual([]);

    await fireEvent.changeText(nameField(), 'Lisbon in May');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(useSaved.getState().phrasebooks[0]?.title).toBe('Lisbon in May');
    expect(router.back).toHaveBeenCalled();
  });

  it('says so when the phrasebook to rename is gone', async () => {
    await renderWithProviders(<PhrasebookFormScreen id="b_missing" />);
    expect(screen.getByText('Phrasebook not found')).toBeOnTheScreen();
    // The header's close button and the empty state's action both leave the modal.
    const closeButtons = screen.getAllByRole('button', { name: 'Close' });
    expect(closeButtons).toHaveLength(2);
    await fireEvent.press(closeButtons[1]!);
    expect(router.back).toHaveBeenCalled();
  });
});
